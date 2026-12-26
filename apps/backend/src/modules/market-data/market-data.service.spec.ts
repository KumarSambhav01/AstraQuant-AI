import { HttpException, NotFoundException } from '@nestjs/common';

jest.mock('@astraquant/shared-config', () => ({
  env: { FINNHUB_API_KEY: 'test-key' },
}));
jest.mock('../../infrastructure/cache', () => ({
  CacheService: class {},
  CACHE_TTL: jest.requireActual<
    typeof import('../../infrastructure/cache/cache.constants')
  >('../../infrastructure/cache/cache.constants').CACHE_TTL,
}));

import { MarketDataService } from './market-data.service';

function setup() {
  const store = new Map<string, unknown>();
  const cacheService = {
    get: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    set: jest.fn((key: string, value: unknown) => {
      store.set(key, value);

      return Promise.resolve();
    }),
  };

  return {
    store,
    cacheService,
    service: new MarketDataService(cacheService as never),
  };
}

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

describe('MarketDataService', () => {
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  describe('cached', () => {
    it('serves fresh copies without calling the loader', async () => {
      const { service } = setup();
      const load = jest.fn().mockResolvedValue({ a: 1 });

      await service.cached('k', 60, load);
      const second = await service.cached('k', 60, load);

      expect(load).toHaveBeenCalledTimes(1);
      expect(second).toMatchObject({ data: { a: 1 }, stale: false });
    });

    it('returns the last copy marked stale when the provider rate-limits', async () => {
      const { service, store } = setup();

      store.set('k', { data: ['old'], fetchedAt: Date.now() - 120_000 });

      const result = await service.cached('k', 60, () =>
        Promise.reject(new HttpException('limit', 429)),
      );

      expect(result).toMatchObject({ data: ['old'], stale: true });
    });

    it('throws when there is no copy, and never masks a 404', async () => {
      const { service, store } = setup();

      await expect(
        service.cached('none', 60, () =>
          Promise.reject(new HttpException('limit', 429)),
        ),
      ).rejects.toMatchObject({ status: 429 });

      store.set('k', { data: 1, fetchedAt: 0 });

      await expect(
        service.cached('k', 60, () =>
          Promise.reject(new NotFoundException('gone')),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refreshes an expired copy and ignores entries in the old format', async () => {
      const { service, store } = setup();

      store.set('k', { price: 1 });

      const result = await service.cached('k', 60, () => Promise.resolve(2));

      expect(result).toMatchObject({ data: 2, stale: false });
      expect(store.get('k')).toMatchObject({ data: 2 });
    });
  });

  describe('Finnhub requests', () => {
    it('maps a 429 to 429 and fails fast during the cooldown', async () => {
      const { service } = setup();
      const fetchMock = jest.fn().mockResolvedValue(jsonResponse(429, {}));

      global.fetch = fetchMock;

      await expect(service.getMarketStatus()).rejects.toMatchObject({
        status: 429,
      });
      await expect(service.getCompanyProfile('AAPL')).rejects.toMatchObject({
        status: 429,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('searches US symbols and reads the earnings calendar', async () => {
      const { service } = setup();
      const fetchMock = jest
        .fn<Promise<Response>, [URL]>()
        .mockResolvedValueOnce(
          jsonResponse(200, { result: [{ symbol: 'AAPL' }] }),
        )
        .mockResolvedValueOnce(
          jsonResponse(200, { earningsCalendar: [{ symbol: 'AAPL' }] }),
        );

      global.fetch = fetchMock;

      await expect(service.searchSymbols('apple')).resolves.toEqual([
        { symbol: 'AAPL' },
      ]);
      await expect(
        service.getEarningsCalendar('2026-12-26', '2027-01-08'),
      ).resolves.toEqual([{ symbol: 'AAPL' }]);

      const searchUrl = new URL(String(fetchMock.mock.calls[0][0]));

      expect(searchUrl.pathname).toBe('/api/v1/search');
      expect(searchUrl.searchParams.get('exchange')).toBe('US');
      expect(
        new URL(String(fetchMock.mock.calls[1][0])).searchParams.has('symbol'),
      ).toBe(false);
    });

    it('rejects a malformed earnings response', async () => {
      const { service } = setup();

      global.fetch = jest.fn().mockResolvedValue(jsonResponse(200, {}));

      await expect(
        service.getEarningsCalendar('2026-12-26', '2027-01-08', 'AAPL'),
      ).rejects.toMatchObject({ status: 502 });
    });
  });
});
