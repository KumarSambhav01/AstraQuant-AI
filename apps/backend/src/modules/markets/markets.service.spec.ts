import { HttpException } from '@nestjs/common';

jest.mock('../market-data', () => ({
  MarketDataService: class {},
  ...jest.requireActual<typeof import('../market-data/finnhub.types')>(
    '../market-data/finnhub.types',
  ),
}));
jest.mock('../portfolio', () => ({ PortfolioService: class {} }));
jest.mock('../watchlists', () => ({ WatchlistService: class {} }));
jest.mock('../../infrastructure/cache', () => ({
  CACHE_TTL: jest.requireActual<
    typeof import('../../infrastructure/cache/cache.constants')
  >('../../infrastructure/cache/cache.constants').CACHE_TTL,
}));

import { EarningsReason, LARGE_CAP_UNIVERSE } from './markets.constants';
import { MarketsService, normalizeEarnings } from './markets.service';

const quote = (symbol: string, changePercent: number) => ({
  symbol,
  price: 100,
  change: changePercent,
  changePercent,
  high: 0,
  low: 0,
  open: 0,
  previousClose: 0,
  timestamp: 1_798_146_000,
});

function setup() {
  const marketDataService = {
    cached: jest.fn(
      async (_key: string, _ttl: number, load: () => Promise<unknown>) => ({
        data: await load(),
        stale: false,
        fetchedAt: '2026-12-26T00:00:00.000Z',
      }),
    ),
    getQuoteWithFallback: jest.fn(),
    getMarketStatus: jest.fn().mockResolvedValue({
      exchange: 'US',
      isOpen: true,
      session: 'regular',
      holiday: null,
      timezone: 'America/New_York',
      t: 1_798_146_000,
    }),
    getEarningsCalendar: jest.fn(),
  };
  const portfolioService = {
    getOpenSymbols: jest.fn().mockResolvedValue(['SHOP']),
  };
  const watchlistService = {
    findAll: jest
      .fn()
      .mockResolvedValue([{ symbol: 'aapl' }, { symbol: 'ROKU' }]),
  };

  return {
    marketDataService,
    portfolioService,
    watchlistService,
    service: new MarketsService(
      marketDataService as never,
      portfolioService as never,
      watchlistService as never,
    ),
  };
}

describe('MarketsService', () => {
  describe('getOverview', () => {
    it('labels ETFs, ranks movers within the fixed list and reports gaps', async () => {
      const ctx = setup();
      const moves: Record<string, number> = {
        NVDA: 4,
        TSLA: -6,
        AAPL: 1,
        JPM: -1,
        MSFT: 0,
      };

      ctx.marketDataService.getQuoteWithFallback.mockImplementation(
        (symbol: string) => {
          if (symbol === 'META') {
            return Promise.reject(new HttpException('limit', 429));
          }

          return Promise.resolve({
            data: quote(symbol, moves[symbol] ?? 0.5),
            stale: symbol === 'SPY',
            fetchedAt: '2026-12-26T00:00:00.000Z',
          });
        },
      );

      const result = await ctx.service.getOverview();

      expect(result.etfs.map((e) => e.symbol)).toEqual([
        'SPY',
        'QQQ',
        'DIA',
        'IWM',
      ]);
      expect(result.etfs[0].tracks).toBe('S&P 500');
      expect(result.status).toMatchObject({ isOpen: true, session: 'regular' });
      expect(result.movers.universeLabel).toBe('Among 20 large US companies');
      expect(result.movers.gainers[0].symbol).toBe('NVDA');
      expect(
        result.movers.gainers.every((g) => (g.changePercent ?? 0) > 0),
      ).toBe(true);
      expect(result.movers.gainers).toHaveLength(5);
      expect(result.movers.losers.map((l) => l.symbol)).toEqual([
        'TSLA',
        'JPM',
      ]);
      expect(result.movers.unavailableSymbols).toEqual(['META']);
      expect(result.stale).toBe(true);

      const requested =
        ctx.marketDataService.getQuoteWithFallback.mock.calls.map(
          ([symbol]) => symbol as string,
        );

      expect(new Set(requested)).toEqual(
        new Set([
          'SPY',
          'QQQ',
          'DIA',
          'IWM',
          '^NSEI',
          '^BSESN',
          ...LARGE_CAP_UNIVERSE.map((s) => s.symbol),
        ]),
      );
      expect(result.indices.map((i) => i.name)).toEqual(['NIFTY 50', 'SENSEX']);
      // Indian indices never join the US movers.
      expect(result.movers.universe).not.toContain('^NSEI');
    });

    it('labels every quote with its currency, INR for the Indian indices', async () => {
      const ctx = setup();

      ctx.marketDataService.getQuoteWithFallback.mockImplementation(
        (symbol: string) =>
          Promise.resolve({
            data: {
              ...quote(symbol, 0.5),
              currency: symbol.startsWith('^') ? 'INR' : 'USD',
            },
            stale: false,
            fetchedAt: '2026-12-26T00:00:00.000Z',
          }),
      );

      const result = await ctx.service.getOverview();

      expect(result.indices.map((i) => i.currency)).toEqual(['INR', 'INR']);
      expect(result.etfs.every((e) => e.currency === 'USD')).toBe(true);
    });

    it('returns a null status instead of failing', async () => {
      const ctx = setup();

      ctx.marketDataService.getQuoteWithFallback.mockRejectedValue(
        new Error('down'),
      );
      ctx.marketDataService.getMarketStatus.mockRejectedValue(
        new Error('down'),
      );

      const result = await ctx.service.getOverview();

      expect(result.status).toBeNull();
      expect(result.etfs.every((e) => e.price === null)).toBe(true);
      expect(result.movers.gainers).toEqual([]);
      expect(result.movers.unavailableSymbols).toHaveLength(20);
    });
  });

  describe('getEarnings', () => {
    it('keeps large caps plus the user holdings and watchlist, with reasons', async () => {
      const ctx = setup();
      const today = new Date().toISOString().slice(0, 10);

      ctx.marketDataService.getEarningsCalendar.mockResolvedValue([
        { symbol: 'ROKU', date: today, hour: 'amc', epsEstimate: 0.1 },
        { symbol: 'AAPL', date: today, hour: '', quarter: 1, year: 2027 },
        { symbol: 'ZZZZ', date: today },
        { symbol: 'SHOP', date: 'bad-date' },
      ]);

      const result = await ctx.service.getEarnings('user-1');

      expect(ctx.portfolioService.getOpenSymbols).toHaveBeenCalledWith(
        'user-1',
      );
      expect(ctx.watchlistService.findAll).toHaveBeenCalledWith('user-1');
      expect(ctx.marketDataService.getEarningsCalendar).toHaveBeenCalledTimes(
        1,
      );
      expect(result.items.map((i) => i.symbol)).toEqual(['AAPL', 'ROKU']);
      expect(result.items[0]).toMatchObject({
        name: 'Apple',
        hour: null,
        reasons: [EarningsReason.LARGE_CAP, EarningsReason.WATCHLIST],
      });
      expect(result.items[1]).toMatchObject({ name: null, hour: 'amc' });
      expect(result.symbolsTracked).toBe(22);
      expect(result.from).toBe(today);
    });
  });

  it('normalizeEarnings drops rows without symbol or date', () => {
    expect(
      normalizeEarnings([
        { symbol: 'aapl', date: '2027-01-27', revenueEstimate: Number.NaN },
        { date: '2027-01-27' },
      ]),
    ).toEqual([
      {
        symbol: 'AAPL',
        date: '2027-01-27',
        hour: null,
        quarter: null,
        year: null,
        epsEstimate: null,
        revenueEstimate: null,
      },
    ]);
  });
});
