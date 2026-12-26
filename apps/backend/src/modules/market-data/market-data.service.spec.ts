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
  const indianProvider = {
    name: 'test',
    getQuote: jest.fn((symbol: string) =>
      Promise.resolve({
        symbol,
        price: 1228.8,
        change: -6.2,
        changePercent: -0.5,
        high: 1235.6,
        low: 1223,
        open: 1235,
        previousClose: 1235,
        timestamp: 1798106887,
        currency: 'INR',
        exchange: 'NSE',
      }),
    ),
    getHistory: jest.fn((symbol: string, range: string) =>
      Promise.resolve({
        symbol,
        currency: 'INR',
        range,
        interval: '1d',
        points: [{ time: 1, close: 1200 }],
      }),
    ),
    search: jest.fn().mockResolvedValue([]),
  };

  return {
    store,
    cacheService,
    indianProvider,
    service: new MarketDataService(
      cacheService as never,
      indianProvider as never,
    ),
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

    it('aborts a hung Finnhub call with a timeout and maps it to 504', async () => {
      const { service } = setup();
      const fetchMock = jest.fn((_url: URL, init?: RequestInit) => {
        expect(init?.signal).toBeInstanceOf(AbortSignal);

        const error = new Error('The operation was aborted due to timeout');
        error.name = 'TimeoutError';

        return Promise.reject(error);
      });

      global.fetch = fetchMock as never;

      await expect(service.getMarketStatus()).rejects.toMatchObject({
        status: 504,
      });
    });

    it('getLatestQuote serves the last saved quote marked stale when Finnhub is down', async () => {
      const { service, store } = setup();
      const quote = { c: 101, d: 1, dp: 1, h: 102, l: 99, o: 100, pc: 100, t: 1_766_700_000 };

      global.fetch = jest.fn().mockResolvedValue(jsonResponse(200, quote));

      const fresh = await service.getLatestQuote('aapl');

      expect(fresh).toMatchObject({ symbol: 'AAPL', price: 101 });
      expect(fresh.stale).toBeUndefined();

      // Both short-lived copies expire; only the 7-day "last" copy remains.
      store.delete('market:quote:AAPL');
      const last = store.get('market:quote:last:AAPL') as { fetchedAt: number };
      last.fetchedAt -= 60 * 60 * 1000;
      global.fetch = jest.fn().mockRejectedValue(new TypeError('fetch failed'));

      const stale = await service.getLatestQuote('AAPL');

      expect(stale).toMatchObject({ symbol: 'AAPL', price: 101, stale: true });
      expect(typeof stale.fetchedAt).toBe('string');
    });

    it('getLatestQuote still throws when there is no saved quote', async () => {
      const { service } = setup();

      global.fetch = jest.fn().mockResolvedValue(jsonResponse(503, {}));

      await expect(service.getLatestQuote('MSFT')).rejects.toMatchObject({
        status: 502,
      });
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

  describe('market routing', () => {
    it('sends NSE/BSE symbols and Indian indices to the Indian provider, never to Finnhub', async () => {
      const { service, indianProvider } = setup();
      const fetchMock = jest.fn();

      global.fetch = fetchMock;

      const quote = await service.getQuote('reliance.ns');

      expect(quote).toMatchObject({ symbol: 'RELIANCE.NS', currency: 'INR' });
      await service.getQuote('M&M.BO');
      await service.getQuote('^NSEI');
      expect(indianProvider.getQuote.mock.calls.map(([s]) => s)).toEqual([
        'RELIANCE.NS',
        'M&M.BO',
        '^NSEI',
      ]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('labels Finnhub quotes USD, also for quotes cached before currencies', async () => {
      const { service, store } = setup();

      global.fetch = jest.fn().mockResolvedValue(
        jsonResponse(200, { c: 10, d: 1, dp: 10, h: 11, l: 9, o: 9, pc: 9, t: 1 }),
      );

      await expect(service.getQuote('AAPL')).resolves.toMatchObject({
        currency: 'USD',
        exchange: 'US',
      });

      store.set('market:quote:MSFT', { symbol: 'MSFT', price: 5 });
      await expect(service.getQuote('MSFT')).resolves.toMatchObject({
        currency: 'USD',
      });
    });

    it('rejects unknown index symbols', async () => {
      const { service } = setup();

      await expect(service.getQuote('^GSPC')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('serves price history for Indian stocks only, with a stale fallback', async () => {
      const { service, indianProvider } = setup();

      await expect(
        service.getPriceHistory('TCS.NS', '1M'),
      ).resolves.toMatchObject({ stale: false, data: { currency: 'INR' } });
      await expect(service.getPriceHistory('AAPL', '1M')).rejects.toMatchObject(
        { status: 400 },
      );

      jest.useFakeTimers({ now: Date.now() + 60 * 60 * 1000 });
      indianProvider.getHistory.mockRejectedValueOnce(
        new HttpException('busy', 503),
      );

      await expect(
        service.getPriceHistory('TCS.NS', '1M'),
      ).resolves.toMatchObject({ stale: true });
    });
  });

  describe('Indian quote cache', () => {
    // Wednesday 2026-12-23, 11:00 IST (open) and 18:00 IST (closed).
    const OPEN = new Date('2026-12-23T05:30:00Z');
    const CLOSED = new Date('2026-12-23T12:30:00Z');

    it('keeps a quote 15 minutes while NSE is open', async () => {
      const { service, indianProvider } = setup();

      jest.useFakeTimers({ now: OPEN });
      await service.getQuote('TCS.NS');
      jest.setSystemTime(OPEN.getTime() + 14 * 60_000);
      await service.getQuote('TCS.NS');
      expect(indianProvider.getQuote).toHaveBeenCalledTimes(1);

      jest.setSystemTime(OPEN.getTime() + 16 * 60_000);
      await service.getQuote('TCS.NS');
      expect(indianProvider.getQuote).toHaveBeenCalledTimes(2);
    });

    it('keeps a quote until the next open while NSE is closed', async () => {
      const { service, indianProvider } = setup();

      jest.useFakeTimers({ now: CLOSED });
      await service.getQuote('TCS.NS');
      // Thursday 09:00 IST: still before the open.
      jest.setSystemTime(new Date('2026-12-24T03:30:00Z'));
      await service.getQuote('TCS.NS');
      expect(indianProvider.getQuote).toHaveBeenCalledTimes(1);

      // Thursday 09:20 IST: open again, so refreshed.
      jest.setSystemTime(new Date('2026-12-24T03:50:00Z'));
      await service.getQuote('TCS.NS');
      expect(indianProvider.getQuote).toHaveBeenCalledTimes(2);
    });

    it('serves the last saved price with its time when Yahoo fails', async () => {
      const { service, indianProvider } = setup();

      jest.useFakeTimers({ now: OPEN });
      await service.getQuote('TCS.NS');
      jest.setSystemTime(OPEN.getTime() + 60 * 60_000);
      indianProvider.getQuote.mockRejectedValueOnce(
        new HttpException('blocked', 502),
      );

      await expect(service.getQuote('TCS.NS')).resolves.toMatchObject({
        price: 1228.8,
        stale: true,
        fetchedAt: OPEN.toISOString(),
      });
    });

    it('says "Indian prices are temporarily unavailable" with nothing saved, and keeps 404s', async () => {
      const { service, indianProvider } = setup();

      indianProvider.getQuote.mockRejectedValueOnce(
        new HttpException('rate limited', 429),
      );
      await expect(service.getQuote('TCS.NS')).rejects.toMatchObject({
        status: 503,
        message: 'Indian prices are temporarily unavailable',
      });

      indianProvider.getQuote.mockRejectedValueOnce(
        new NotFoundException('No market data found for NOPE.NS'),
      );
      await expect(service.getQuote('NOPE.NS')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('leaves US quotes on Finnhub with their 5-minute cache when Yahoo is down', async () => {
      const { service, indianProvider } = setup();

      indianProvider.getQuote.mockRejectedValue(new HttpException('down', 502));
      global.fetch = jest.fn().mockResolvedValue(
        jsonResponse(200, { c: 10, d: 1, dp: 10, h: 11, l: 9, o: 9, pc: 9, t: 1 }),
      );

      await expect(service.getQuote('AAPL')).resolves.toMatchObject({
        price: 10,
        currency: 'USD',
      });
      await expect(service.getQuoteWithFallback('AAPL')).resolves.toMatchObject({
        stale: false,
      });
      expect(indianProvider.getQuote).not.toHaveBeenCalled();
    });
  });
});
