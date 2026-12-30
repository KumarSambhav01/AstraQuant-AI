import { HttpException } from '@nestjs/common';

jest.mock('../market-data', () => ({
  MarketDataService: class {},
  ...jest.requireActual<typeof import('../market-data/finnhub.types')>(
    '../market-data/finnhub.types',
  ),
}));
jest.mock('../../infrastructure/cache', () => ({
  CACHE_TTL: jest.requireActual<
    typeof import('../../infrastructure/cache/cache.constants')
  >('../../infrastructure/cache/cache.constants').CACHE_TTL,
}));

import { ReportPart } from './research.constants';
import {
  normalizeMetrics,
  normalizePeers,
  normalizeSearchResults,
} from './research-normalizer';
import { ResearchService } from './research.service';

const future = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

function setup() {
  const marketDataService = {
    cached: jest.fn(
      async (_key: string, _ttl: number, load: () => Promise<unknown>) => ({
        data: await load(),
        stale: false,
        fetchedAt: '2026-12-26T00:00:00.000Z',
      }),
    ),
    getCompanyProfile: jest.fn().mockResolvedValue({
      name: 'Apple Inc.',
      finnhubIndustry: 'Technology',
      currency: 'USD',
      marketCapitalization: 5_000_000,
      logo: 'javascript:alert(1)',
      weburl: 'https://www.apple.com/',
    }),
    getBasicFinancials: jest.fn().mockResolvedValue({
      metric: {
        peTTM: 38,
        '52WeekHigh': 360.8,
        '52WeekHighDate': '2026-11-13',
      },
    }),
    getRecommendationTrends: jest.fn().mockResolvedValue([
      {
        period: '2026-11-01',
        strongBuy: 11,
        buy: 19,
        hold: 15,
        sell: 3,
        strongSell: 1,
      },
      {
        period: '2026-12-01',
        strongBuy: 12,
        buy: 21,
        hold: 13,
        sell: 3,
        strongSell: 2,
      },
    ]),
    getPeers: jest.fn().mockResolvedValue(['AAPL', 'DELL', 'dell', 'HPQ', 7]),
    getEarningsCalendar: jest.fn().mockResolvedValue([
      { symbol: 'AAPL', date: future(40), hour: 'amc', epsEstimate: 2.96 },
      { symbol: 'AAPL', date: future(5), hour: '', epsEstimate: null },
    ]),
    searchSymbols: jest.fn(),
    getIndianCompany: jest.fn().mockResolvedValue({ symbol: 'KROSS.NS', sector: 'Consumer Cyclical' }),
    searchIndianSymbols: jest.fn().mockResolvedValue([]),
  };

  return {
    marketDataService,
    service: new ResearchService(marketDataService as never),
  };
}

describe('ResearchService', () => {
  describe('getReport', () => {
    it('assembles every part from the provider', async () => {
      const { service } = setup();

      const report = await service.getReport(' aapl ');

      expect(report.symbol).toBe('AAPL');
      expect(report.profile).toMatchObject({
        name: 'Apple Inc.',
        industry: 'Technology',
        logo: null,
        website: 'https://www.apple.com/',
      });
      expect(report.metrics).toMatchObject({
        peTTM: 38,
        week52High: 360.8,
        week52HighDate: '2026-11-13',
        beta: null,
      });
      expect(report.recommendations?.map((r) => r.period)).toEqual([
        '2026-12-01',
        '2026-11-01',
      ]);
      expect(report.peers).toEqual(['DELL', 'HPQ']);
      expect(report.nextEarnings).toMatchObject({
        date: future(5),
        hour: null,
      });
      expect(report.unavailable).toEqual([]);
    });

    it('returns null for a failed part instead of an error', async () => {
      const { service, marketDataService } = setup();

      marketDataService.getBasicFinancials.mockRejectedValue(
        new HttpException('limit', 429),
      );
      marketDataService.getPeers.mockRejectedValue(new Error('down'));

      const report = await service.getReport('AAPL');

      expect(report.metrics).toBeNull();
      expect(report.peers).toBeNull();
      expect(report.profile).not.toBeNull();
      expect(report.unavailable).toEqual([
        ReportPart.METRICS,
        ReportPart.PEERS,
      ]);
    });

    it('is a 404 when the provider knows nothing about the symbol', async () => {
      const { service, marketDataService } = setup();

      marketDataService.getCompanyProfile.mockResolvedValue({});
      marketDataService.getBasicFinancials.mockResolvedValue({ metric: {} });
      marketDataService.getRecommendationTrends.mockResolvedValue([]);
      marketDataService.getPeers.mockResolvedValue([]);
      marketDataService.getEarningsCalendar.mockResolvedValue([]);

      await expect(service.getReport('ZZZZQ')).rejects.toMatchObject({
        status: 404,
      });
    });

    it('throws the provider error when every part fails', async () => {
      const { service, marketDataService } = setup();
      const limit = new HttpException('limit', 429);

      for (const fn of [
        marketDataService.getCompanyProfile,
        marketDataService.getBasicFinancials,
        marketDataService.getRecommendationTrends,
        marketDataService.getPeers,
        marketDataService.getEarningsCalendar,
      ]) {
        fn.mockRejectedValue(limit);
      }

      await expect(service.getReport('AAPL')).rejects.toBe(limit);
    });
  });

  describe('search', () => {
    it('normalises the query and caches per query', async () => {
      const { service, marketDataService } = setup();

      marketDataService.searchSymbols.mockResolvedValue([
        { symbol: 'AAPL', description: 'Apple Inc.', type: 'Common Stock' },
      ]);

      const result = await service.search('  Apple   Inc ');

      expect(marketDataService.searchSymbols).toHaveBeenCalledWith('apple inc');
      expect(marketDataService.cached.mock.calls[0][0]).toBe(
        'research:search:v2:apple inc',
      );
      expect(marketDataService.cached.mock.calls[1][0]).toBe(
        'research:search:in:apple inc',
      );
      expect(result.results).toEqual([
        {
          symbol: 'AAPL',
          name: 'Apple Inc.',
          type: 'Common Stock',
          exchange: 'US',
          currency: 'USD',
        },
      ]);
      expect(result.unavailableMarkets).toEqual([]);
    });

    it('merges US and NSE/BSE results with exchange labels and survives one market failing', async () => {
      const { service, marketDataService } = setup();

      marketDataService.searchSymbols.mockResolvedValue([
        { symbol: 'TTM', description: 'Tata Motors ADR', type: 'ADR' },
      ]);
      marketDataService.searchIndianSymbols.mockResolvedValue([
        { symbol: 'TMCV.NS', name: 'Tata Motors', exchange: 'NSE', type: 'Equity' },
        { symbol: 'TMCV.BO', name: 'Tata Motors', exchange: 'BSE', type: 'Equity' },
      ]);

      const merged = await service.search('tata motors');

      expect(merged.results.map((r) => [r.symbol, r.exchange, r.currency])).toEqual([
        ['TTM', 'US', 'USD'],
        ['TMCV.NS', 'NSE', 'INR'],
        ['TMCV.BO', 'BSE', 'INR'],
      ]);

      marketDataService.searchSymbols.mockRejectedValue(new HttpException('busy', 429));

      const partial = await service.search('tata');

      expect(partial.unavailableMarkets).toEqual(['US']);
      expect(partial.results.map((r) => r.symbol)).toEqual(['TMCV.NS', 'TMCV.BO']);
    });

    it('puts the company that was typed first, whichever market it trades in', async () => {
      const { service, marketDataService } = setup();
      const nse = (symbol: string, name: string) => ({ symbol, name, exchange: 'NSE', type: 'Equity' });

      marketDataService.searchSymbols.mockResolvedValue([
        { symbol: 'JOB', description: 'Studio Holdings', type: 'Common Stock' },
        { symbol: 'KRS', description: 'Krossover Inc', type: 'Common Stock' },
      ]);
      marketDataService.searchIndianSymbols.mockResolvedValue([
        nse('JIOFIN.NS', 'Jio Financial Services Limited'),
        nse('JPL.NS', 'Jio Platforms Limited'),
      ]);
      expect((await service.search('jio')).results.map((r) => r.symbol).slice(0, 2)).toEqual(['JIOFIN.NS', 'JPL.NS']);

      marketDataService.searchIndianSymbols.mockResolvedValue([nse('KROSS.NS', 'Kross Limited')]);
      expect((await service.search('kross')).results[0].symbol).toBe('KROSS.NS');
    });

    it('returns company facts for NSE/BSE symbols only', async () => {
      const { service, marketDataService } = setup();

      await expect(service.getIndianCompany(' kross.ns ')).resolves.toMatchObject({ sector: 'Consumer Cyclical', stale: false });
      expect(marketDataService.getIndianCompany).toHaveBeenCalledWith('KROSS.NS');
      await expect(service.getIndianCompany('AAPL')).rejects.toThrow(/NSE/);
      await expect(service.getIndianCompany('^NSEI')).rejects.toThrow(/NSE/);
    });

    it('never asks Finnhub about Indian stocks', async () => {
      const { service, marketDataService } = setup();

      await expect(service.getReport('RELIANCE.NS')).rejects.toThrow(
        'Research is not available for Indian stocks yet.',
      );
      await expect(service.getProfile('TCS.BO')).resolves.toMatchObject({
        data: null,
      });
      expect(marketDataService.getCompanyProfile).not.toHaveBeenCalled();
    });
  });
});

describe('research normalizers', () => {
  it('puts an exact ticker match first and drops invalid or duplicate rows', () => {
    const results = normalizeSearchResults(
      [
        { symbol: 'APLE', description: 'Apple Hospitality' },
        { symbol: 'AAPL', description: 'Apple Inc.' },
        { symbol: 'AAPL', description: 'Apple again' },
        { symbol: 'BAD SYMBOL', description: 'x' },
        { symbol: 'NONAME' },
      ],
      'aapl',
    );

    expect(results.map((r) => r.symbol)).toEqual(['AAPL', 'APLE']);
  });

  it('returns null metrics when nothing useful is present', () => {
    expect(normalizeMetrics({ metric: { peTTM: 'n/a' } })).toBeNull();
    expect(normalizeMetrics({})).toBeNull();
  });

  it('caps peers at 10', () => {
    const many = Array.from({ length: 15 }, (_, i) => `P${i}`);

    expect(normalizePeers(many, 'AAPL')).toHaveLength(10);
  });
});
