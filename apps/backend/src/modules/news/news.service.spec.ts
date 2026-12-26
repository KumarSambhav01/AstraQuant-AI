import { BadGatewayException } from '@nestjs/common';

// The real services pull in env validation and Mongo; NewsService only needs these methods.
jest.mock('../market-data', () => ({ MarketDataService: class {} }));
jest.mock('../portfolio', () => ({ PortfolioService: class {} }));
jest.mock('../watchlists', () => ({ WatchlistService: class {} }));
jest.mock('../../infrastructure/cache', () => ({
  CacheService: class {},
  CACHE_TTL: jest.requireActual<
    typeof import('../../infrastructure/cache/cache.constants')
  >('../../infrastructure/cache/cache.constants').CACHE_TTL,
}));

import type { FinnhubNewsItem } from '../market-data';

import { NewsCategory } from './news.constants';
import { NewsService } from './news.service';

const PAGE = { page: 1, limit: 20 };

const item = (overrides: Partial<FinnhubNewsItem> = {}): FinnhubNewsItem => ({
  id: 1,
  headline: 'Headline',
  summary: 'Summary',
  source: 'Reuters',
  url: 'https://example.com/a',
  image: 'https://example.com/a.jpg',
  datetime: 1_766_700_000,
  category: 'company',
  related: 'AAPL',
  ...overrides,
});

function setup() {
  const store = new Map<string, unknown>();

  const cacheService = {
    get: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    set: jest.fn((key: string, value: unknown) => {
      store.set(key, value);

      return Promise.resolve();
    }),
  };
  const marketDataService = {
    getMarketNews: jest.fn<Promise<FinnhubNewsItem[]>, [string]>(),
    getCompanyNews: jest.fn<
      Promise<FinnhubNewsItem[]>,
      [string, string, string]
    >(),
  };
  const watchlistService = {
    findAll: jest
      .fn<Promise<{ symbol: string }[]>, [string]>()
      .mockResolvedValue([]),
  };
  const portfolioService = {
    getOpenSymbols: jest
      .fn<Promise<string[]>, [string]>()
      .mockResolvedValue([]),
  };

  const service = new NewsService(
    marketDataService as never,
    cacheService as never,
    watchlistService as never,
    portfolioService as never,
  );

  return {
    service,
    cacheService,
    marketDataService,
    watchlistService,
    portfolioService,
    store,
  };
}

describe('NewsService', () => {
  afterEach(() => jest.useRealTimers());

  describe('getMarketNews', () => {
    it('cleans items, drops invalid ones and sorts newest first', async () => {
      const { service, marketDataService } = setup();

      marketDataService.getMarketNews.mockResolvedValue([
        item({ id: 1, datetime: 100, url: 'https://example.com/old' }),
        item({ id: 2, headline: '   ' }),
        item({ id: 3, url: 'javascript:alert(1)' }),
        item({ id: 4, url: 'not a url' }),
        item({
          id: 5,
          datetime: 300,
          url: 'http://example.com/new',
          image: 'ftp://x/y.png',
        }),
        item({ id: 6, headline: undefined }),
      ]);

      const result = await service.getMarketNews(NewsCategory.CRYPTO, PAGE);

      expect(marketDataService.getMarketNews).toHaveBeenCalledWith('crypto');
      expect(result.items.map((a) => a.id)).toEqual(['5', '1']);
      expect(result.items[0]).toEqual({
        id: '5',
        headline: 'Headline',
        summary: 'Summary',
        source: 'Reuters',
        url: 'http://example.com/new',
        image: null,
        publishedAt: new Date(300_000).toISOString(),
        symbol: null,
        category: 'crypto',
      });
      expect(result.pagination.total).toBe(2);
    });

    it('caches per category for 10 minutes and serves the cache next time', async () => {
      const { service, marketDataService, cacheService } = setup();

      marketDataService.getMarketNews.mockResolvedValue([item()]);

      await service.getMarketNews(NewsCategory.GENERAL, PAGE);
      await service.getMarketNews(NewsCategory.GENERAL, PAGE);

      expect(marketDataService.getMarketNews).toHaveBeenCalledTimes(1);
      expect(cacheService.set).toHaveBeenCalledWith(
        'news:market:general',
        expect.any(Array),
        600,
      );
    });

    it('does not cache provider errors', async () => {
      const { service, marketDataService, cacheService } = setup();

      marketDataService.getMarketNews.mockRejectedValue(
        new BadGatewayException('Market data provider request failed'),
      );

      await expect(
        service.getMarketNews(NewsCategory.FOREX, PAGE),
      ).rejects.toBeInstanceOf(BadGatewayException);
      expect(cacheService.set).not.toHaveBeenCalled();
    });

    it('serves the last saved feed marked stale when the provider fails', async () => {
      const { service, marketDataService, store } = setup();

      marketDataService.getMarketNews.mockResolvedValueOnce([item()]);
      const first = await service.getMarketNews(NewsCategory.GENERAL, PAGE);

      expect(first.stale).toBe(false);

      store.delete('news:market:general'); // fresh copy expired
      marketDataService.getMarketNews.mockRejectedValueOnce(
        new BadGatewayException('Market data provider request failed'),
      );

      const second = await service.getMarketNews(NewsCategory.GENERAL, PAGE);

      expect(second.stale).toBe(true);
      expect(second.items).toEqual(first.items);
    });

    it('paginates', async () => {
      const { service, marketDataService } = setup();

      marketDataService.getMarketNews.mockResolvedValue(
        Array.from({ length: 5 }, (_, i) =>
          item({ id: i, datetime: 1000 - i, url: `https://example.com/${i}` }),
        ),
      );

      const result = await service.getMarketNews(NewsCategory.MERGER, {
        page: 2,
        limit: 2,
      });

      expect(result.items.map((a) => a.id)).toEqual(['2', '3']);
      expect(result.pagination).toEqual({
        page: 2,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });
  });

  describe('getCompanyNews', () => {
    it('asks for the last 7 days and caches per symbol', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-12-26T12:00:00Z'));
      const { service, marketDataService, cacheService } = setup();

      marketDataService.getCompanyNews.mockResolvedValue([item()]);

      const result = await service.getCompanyNews(' aapl ', PAGE);

      expect(marketDataService.getCompanyNews).toHaveBeenCalledWith(
        'AAPL',
        '2026-12-19',
        '2026-12-26',
      );
      expect(cacheService.set).toHaveBeenCalledWith(
        'news:company:AAPL',
        expect.any(Array),
        600,
      );
      expect(result.items[0]).toMatchObject({ symbol: 'AAPL', category: null });
    });
  });

  describe('getForYouNews', () => {
    it('merges holdings and watchlist news, dedupes and sorts newest first', async () => {
      const { service, marketDataService, watchlistService, portfolioService } =
        setup();

      portfolioService.getOpenSymbols.mockResolvedValue(['MSFT']);
      watchlistService.findAll.mockResolvedValue([
        { symbol: 'AAPL' },
        { symbol: 'MSFT' },
      ]);
      marketDataService.getCompanyNews.mockImplementation((symbol) =>
        Promise.resolve(
          symbol === 'MSFT'
            ? [
                item({
                  id: 10,
                  datetime: 200,
                  url: 'https://example.com/shared',
                }),
              ]
            : [
                item({
                  id: 11,
                  datetime: 300,
                  url: 'https://example.com/aapl',
                }),
                item({
                  id: 12,
                  datetime: 100,
                  url: 'https://example.com/shared',
                }),
              ],
        ),
      );

      const result = await service.getForYouNews('user-1', PAGE);

      expect(portfolioService.getOpenSymbols).toHaveBeenCalledWith('user-1');
      expect(watchlistService.findAll).toHaveBeenCalledWith('user-1');
      expect(result.symbols).toEqual(['MSFT', 'AAPL']);
      expect(result.items.map((a) => [a.id, a.symbol])).toEqual([
        ['11', 'AAPL'],
        ['10', 'MSFT'],
      ]);
      expect(result.unavailableSymbols).toEqual([]);
    });

    it('uses at most 10 symbols', async () => {
      const { service, marketDataService, watchlistService } = setup();

      watchlistService.findAll.mockResolvedValue(
        Array.from({ length: 15 }, (_, i) => ({ symbol: `S${i}` })),
      );
      marketDataService.getCompanyNews.mockResolvedValue([]);

      const result = await service.getForYouNews('user-1', PAGE);

      expect(result.symbols).toHaveLength(10);
      expect(marketDataService.getCompanyNews).toHaveBeenCalledTimes(10);
    });

    it('keeps going when one symbol fails', async () => {
      const { service, marketDataService, watchlistService } = setup();

      watchlistService.findAll.mockResolvedValue([
        { symbol: 'AAPL' },
        { symbol: 'BAD' },
      ]);
      marketDataService.getCompanyNews.mockImplementation((symbol) =>
        symbol === 'BAD'
          ? Promise.reject(
              new BadGatewayException('Market data provider request failed'),
            )
          : Promise.resolve([item()]),
      );

      const result = await service.getForYouNews('user-1', PAGE);

      expect(result.items).toHaveLength(1);
      expect(result.unavailableSymbols).toEqual(['BAD']);
    });

    it('fails when every symbol fails', async () => {
      const { service, marketDataService, watchlistService } = setup();

      watchlistService.findAll.mockResolvedValue([{ symbol: 'AAPL' }]);
      marketDataService.getCompanyNews.mockRejectedValue(
        new BadGatewayException('Market data provider request failed'),
      );

      await expect(
        service.getForYouNews('user-1', PAGE),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('returns an empty feed when the user follows nothing', async () => {
      const { service, marketDataService } = setup();

      const result = await service.getForYouNews('user-1', PAGE);

      expect(result.items).toEqual([]);
      expect(result.symbols).toEqual([]);
      expect(marketDataService.getCompanyNews).not.toHaveBeenCalled();
    });

    it('shares the per-symbol cache instead of caching per user', async () => {
      const { service, marketDataService, watchlistService, cacheService } =
        setup();

      watchlistService.findAll.mockResolvedValue([{ symbol: 'AAPL' }]);
      marketDataService.getCompanyNews.mockResolvedValue([item()]);

      await service.getForYouNews('user-1', PAGE);
      await service.getCompanyNews('AAPL', PAGE);

      expect(marketDataService.getCompanyNews).toHaveBeenCalledTimes(1);
      // The fresh copy plus its 7-day "last" backup, both shared per symbol.
      expect(cacheService.set.mock.calls.map(([key]) => key)).toEqual([
        'news:company:AAPL',
        'news:company:AAPL:last',
      ]);
    });
  });
});
