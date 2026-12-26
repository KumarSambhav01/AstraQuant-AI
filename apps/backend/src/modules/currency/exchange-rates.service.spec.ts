jest.mock('../../infrastructure/cache', () => ({
  CacheService: class {},
  CACHE_TTL: jest.requireActual<
    typeof import('../../infrastructure/cache/cache.constants')
  >('../../infrastructure/cache/cache.constants').CACHE_TTL,
}));

import { ServiceUnavailableException } from '@nestjs/common';

import { toDecimal } from '../portfolio/portfolio-decimal';

import { toUsd, usdRate } from './currency-conversion';
import { EXCHANGE_RATES } from './currency.constants';
import {
  ExchangeRatesService,
  parseRatesResponse,
} from './exchange-rates.service';

const NOW = Date.UTC(2026, 11, 26, 12);
const providerBody = (inr = 85.4512) => ({
  result: 'success',
  base_code: 'USD',
  time_last_update_unix: NOW / 1000 - 3600,
  time_next_update_unix: NOW / 1000 + 12 * 3600,
  rates: { USD: 1, INR: inr, EUR: 0.92, bad: 3, ZZZ: -1 },
});

const ok = (body: unknown) =>
  ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as Response;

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
    service: new ExchangeRatesService(cacheService as never),
  };
}

describe('parseRatesResponse', () => {
  it('keeps valid codes as decimal strings and is fresh until the next update', () => {
    const parsed = parseRatesResponse(providerBody(), NOW);

    expect(parsed.rates).toEqual({ USD: '1', INR: '85.4512', EUR: '0.92' });
    expect(parsed.freshUntil).toBe(NOW + 12 * 3600 * 1000);
    expect(parsed.updatedAt).toBe(new Date(NOW - 3600 * 1000).toISOString());
  });

  it('waits at least 15 minutes when the provider is late with its update', () => {
    const late = { ...providerBody(), time_next_update_unix: NOW / 1000 - 60 };

    expect(parseRatesResponse(late, NOW).freshUntil).toBe(
      NOW + EXCHANGE_RATES.MIN_REFRESH_MS,
    );
  });

  it('rejects an error answer', () => {
    expect(() =>
      parseRatesResponse({ result: 'error', base_code: 'USD' }, NOW),
    ).toThrow();
  });
});

describe('ExchangeRatesService', () => {
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  it('fetches once and serves the saved copy until the next provider update', async () => {
    jest.useFakeTimers({ now: NOW });
    const { service, cacheService } = setup();
    const fetchMock = jest.fn().mockResolvedValue(ok(providerBody()));

    global.fetch = fetchMock;

    const first = await service.getRates();
    const second = await service.getRates();

    expect(first).toMatchObject({ base: 'USD', stale: false });
    expect(first.rates.INR).toBe('85.4512');
    expect(second.rates).toBe(first.rates);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(cacheService.set).toHaveBeenCalledWith(
      EXCHANGE_RATES.CACHE_KEY,
      expect.objectContaining({ rates: first.rates }),
      expect.any(Number),
    );
  });

  it('refreshes after the next update time', async () => {
    jest.useFakeTimers({ now: NOW });
    const { service } = setup();
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(ok(providerBody(85)))
      .mockResolvedValueOnce(ok(providerBody(86)));

    global.fetch = fetchMock;
    await service.getRates();

    jest.setSystemTime(NOW + 13 * 3600 * 1000);

    await expect(service.getRates()).resolves.toMatchObject({
      rates: expect.objectContaining({ INR: '86' }),
      stale: false,
    });
  });

  it('serves the last saved rates marked stale when the provider fails', async () => {
    jest.useFakeTimers({ now: NOW });
    const { service } = setup();

    global.fetch = jest.fn().mockResolvedValueOnce(ok(providerBody(85)));
    await service.getRates();

    jest.setSystemTime(NOW + 13 * 3600 * 1000);
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(service.getRates()).resolves.toMatchObject({
      rates: expect.objectContaining({ INR: '85' }),
      stale: true,
    });
  });

  it('reads the saved copy from Redis after a restart', async () => {
    jest.useFakeTimers({ now: NOW });
    const { service, store } = setup();

    // Saved yesterday; its next update time has passed.
    const yesterday = NOW - 86_400_000;

    store.set(
      EXCHANGE_RATES.CACHE_KEY,
      parseRatesResponse(
        { ...providerBody(84), time_next_update_unix: (NOW - 3_600_000) / 1000 },
        yesterday,
      ),
    );
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(service.getRates()).resolves.toMatchObject({
      rates: expect.objectContaining({ INR: '84' }),
      stale: true,
    });
  });

  it('answers 503 with no saved copy, and getRatesOrNull returns null', async () => {
    const { service } = setup();

    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(service.getRates()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(service.getRatesOrNull()).resolves.toBeNull();
  });
});

describe('currency conversion', () => {
  const rates = { USD: '1', INR: '80' };

  it('converts with decimal maths and treats USD as 1', () => {
    expect(toUsd(toDecimal('24000'), 'INR', rates)?.toFixed()).toBe('300');
    expect(toUsd(toDecimal('12.5'), 'USD', null)?.toFixed()).toBe('12.5');
    expect(usdRate('USD', null)?.toFixed()).toBe('1');
  });

  it('returns null for an unknown currency', () => {
    expect(toUsd(toDecimal('1'), 'JPY', rates)).toBeNull();
  });
});
