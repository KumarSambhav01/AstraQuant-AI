import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { CACHE_TTL, CacheService } from '../../infrastructure/cache';

import {
  BASE_CURRENCY,
  CURRENCY_CODE_PATTERN,
  EXCHANGE_RATES,
} from './currency.constants';

export interface ExchangeRates {
  base: typeof BASE_CURRENCY;
  /** Units per 1 USD as decimal strings, USD included. */
  rates: Record<string, string>;
  /** When the provider last updated its rates (ISO). */
  updatedAt: string;
  /** When the provider plans its next update (ISO). */
  nextUpdateAt: string;
  /** true when the provider failed and these are the last saved rates. */
  stale: boolean;
}

interface StoredRates {
  rates: Record<string, string>;
  updatedAt: string;
  nextUpdateAt: string;
  /** Epoch ms until which no new fetch is made. */
  freshUntil: number;
}

interface ProviderResponse {
  result?: unknown;
  base_code?: unknown;
  rates?: unknown;
  time_last_update_unix?: unknown;
  time_next_update_unix?: unknown;
}

const isStored = (value: unknown): value is StoredRates =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as StoredRates).freshUntil === 'number' &&
  typeof (value as StoredRates).rates === 'object' &&
  typeof (value as StoredRates).updatedAt === 'string';

/** Turns the provider's answer into validated decimal-string rates. */
export function parseRatesResponse(
  body: ProviderResponse,
  now: number = Date.now(),
): StoredRates {
  if (
    body.result !== 'success' ||
    body.base_code !== BASE_CURRENCY ||
    typeof body.rates !== 'object' ||
    body.rates === null
  ) {
    throw new Error('Unexpected exchange rate response');
  }

  const rates: Record<string, string> = {};

  for (const [code, value] of Object.entries(body.rates)) {
    if (
      CURRENCY_CODE_PATTERN.test(code) &&
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value > 0
    ) {
      // String() gives the shortest exact decimal form of the provider's number.
      rates[code] = String(value);
    }
  }

  rates[BASE_CURRENCY] = '1';

  const last = Number(body.time_last_update_unix);
  const next = Number(body.time_next_update_unix);

  if (!Number.isFinite(last) || Object.keys(rates).length < 2) {
    throw new Error('Unexpected exchange rate response');
  }

  const nextMs = Number.isFinite(next) && next > 0 ? next * 1000 : 0;

  return {
    rates,
    updatedAt: new Date(last * 1000).toISOString(),
    nextUpdateAt: new Date(nextMs || now + EXCHANGE_RATES.MIN_REFRESH_MS).toISOString(),
    // Cached until the provider's next update (never re-asked more than every 15 min).
    freshUntil: Math.max(nextMs, now + EXCHANGE_RATES.MIN_REFRESH_MS),
  };
}

/**
 * USD-based exchange rates from open.er-api.com (no key). Kept until the
 * provider's next update; the last saved copy is served (stale) when it
 * fails. No rate is ever hard-coded.
 */
@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private memory: StoredRates | null = null;
  private inflight: Promise<StoredRates> | null = null;
  private retryAfter = 0;

  constructor(private readonly cacheService: CacheService) {}

  async getRates(): Promise<ExchangeRates> {
    const saved = await this.loadSaved();
    const now = Date.now();

    if (saved && (now < saved.freshUntil || now < this.retryAfter)) {
      return this.present(saved, now >= saved.freshUntil);
    }

    try {
      this.inflight ??= this.fetchRates().finally(() => {
        this.inflight = null;
      });

      return this.present(await this.inflight, false);
    } catch (error) {
      this.retryAfter = Date.now() + EXCHANGE_RATES.RETRY_AFTER_FAILURE_MS;
      this.logger.warn(
        `Exchange rates unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );

      if (saved) return this.present(saved, true);

      throw new ServiceUnavailableException(
        'Exchange rates are unavailable right now. Please try again later.',
      );
    }
  }

  /** Rates when available, otherwise null (callers degrade instead of failing). */
  async getRatesOrNull(): Promise<ExchangeRates | null> {
    try {
      return await this.getRates();
    } catch {
      return null;
    }
  }

  private present(stored: StoredRates, stale: boolean): ExchangeRates {
    return {
      base: BASE_CURRENCY,
      rates: stored.rates,
      updatedAt: stored.updatedAt,
      nextUpdateAt: stored.nextUpdateAt,
      stale,
    };
  }

  private async loadSaved(): Promise<StoredRates | null> {
    if (this.memory) return this.memory;

    const hit = await this.cacheService.get<unknown>(EXCHANGE_RATES.CACHE_KEY);

    if (isStored(hit)) this.memory = hit;

    return this.memory;
  }

  private async fetchRates(): Promise<StoredRates> {
    const response = await fetch(EXCHANGE_RATES.URL, {
      signal: AbortSignal.timeout(EXCHANGE_RATES.REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Exchange rate provider answered ${response.status}`);
    }

    const stored = parseRatesResponse(
      (await response.json()) as ProviderResponse,
    );

    this.memory = stored;
    await this.cacheService.set(
      EXCHANGE_RATES.CACHE_KEY,
      stored,
      CACHE_TTL.EXCHANGE_RATES_RETENTION,
    );

    return stored;
  }
}
