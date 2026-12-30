import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { env } from '@astraquant/shared-config';

import { CacheService, CACHE_TTL } from '../../infrastructure/cache';

import { ConcurrencyLimiter } from './concurrency-limiter';
import type {
  CachedResult,
  FinnhubBasicFinancials,
  FinnhubCompanyProfile,
  FinnhubEarningsItem,
  FinnhubMarketStatus,
  FinnhubRecommendation,
  FinnhubSymbolSearchItem,
} from './finnhub.types';
import { indianQuoteTtlSeconds } from './indian-market-hours';
import { isIndianSymbol, normalizeSymbol } from './market-symbols';
import {
  INDIAN_MARKET_PROVIDER,
  type ExchangeMarketDataProvider,
  type MarketQuote,
  type PriceHistory,
  type PriceHistoryRange,
  type ProviderCompany, ProviderSearchHit,
} from './providers/market-data-provider';

export type { MarketQuote } from './providers/market-data-provider';

export const FINNHUB_LIMITS = {
  /** Finnhub calls in flight at once (the free plan has a low per-minute quota). */
  MAX_CONCURRENT: 4,
  /** After a 429, calls fail fast for this long instead of hitting Finnhub. */
  RATE_LIMIT_COOLDOWN_MS: 15_000,
  /** A Finnhub call that takes longer is aborted (504), so a hung provider can't hold a slot. */
  REQUEST_TIMEOUT_MS: 8_000,
} as const;

/** 503 message when Yahoo fails and no Indian quote was ever saved. */
export const INDIAN_PRICES_UNAVAILABLE =
  'Indian prices are temporarily unavailable';

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Stored by cached(): the data plus when it was fetched. */
interface CacheEnvelope<T> {
  data: T;
  fetchedAt: number;
}

const isEnvelope = <T>(value: unknown): value is CacheEnvelope<T> =>
  typeof value === 'object' &&
  value !== null &&
  'data' in value &&
  typeof (value as { fetchedAt?: unknown }).fetchedAt === 'number';

/** Provider failures worth answering with stale data: 429, 5xx, network. */
const isProviderFailure = (error: unknown): boolean => {
  if (!(error instanceof HttpException)) return true;

  const status: number = error.getStatus();

  return status === 429 || status >= 500;
};

/** Quotes cached before currencies were added are Finnhub (US, USD) quotes. */
const withCurrency = (quote: MarketQuote): MarketQuote => ({
  ...quote,
  currency: quote.currency ?? 'USD',
  exchange: quote.exchange ?? 'US',
});

/** fetch aborted by AbortSignal.timeout(). */
const isTimeout = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === 'TimeoutError' || error.name === 'AbortError');

interface FinnhubQuoteResponse {
  c: number;
  d: number;
  dp: number;
  h: number;
  l: number;
  o: number;
  pc: number;
  t: number;
}

/** Raw Finnhub news item (market and company news share this shape). */
export interface FinnhubNewsItem {
  category?: unknown;
  datetime?: unknown;
  headline?: unknown;
  id?: unknown;
  image?: unknown;
  related?: unknown;
  source?: unknown;
  summary?: unknown;
  url?: unknown;
}

/** Finnhub market-news categories. */
export type FinnhubNewsCategory = 'general' | 'forex' | 'crypto' | 'merger';

@Injectable()
export class MarketDataService {
  private readonly baseUrl = 'https://finnhub.io/api/v1';
  private readonly logger = new Logger(MarketDataService.name);
  private readonly limiter = new ConcurrencyLimiter(
    FINNHUB_LIMITS.MAX_CONCURRENT,
  );
  private rateLimitedUntil = 0;

  constructor(
    private readonly cacheService: CacheService,
    @Inject(INDIAN_MARKET_PROVIDER)
    private readonly indianProvider: ExchangeMarketDataProvider,
  ) {}

  /**
   * Shared read-through cache for provider data. Fresh for `ttlSeconds`; the
   * last good copy is kept for CACHE_TTL.STALE_RETENTION and returned with
   * `stale: true` when the provider rate-limits (429) or fails. With no
   * copy, the error is thrown. Client errors (e.g. 404) are never masked.
   */
  async cached<T>(
    key: string,
    /** Seconds, or seconds as a function of when the copy was fetched. */
    ttlSeconds: number | ((fetchedAt: Date) => number),
    load: () => Promise<T>,
  ): Promise<CachedResult<T>> {
    const hit = await this.cacheService.get<unknown>(key);
    const envelope = isEnvelope<T>(hit) ? hit : null;
    const freshFor = (fetchedAt: number): number =>
      (typeof ttlSeconds === 'function'
        ? ttlSeconds(new Date(fetchedAt))
        : ttlSeconds) * 1000;

    if (envelope && Date.now() - envelope.fetchedAt < freshFor(envelope.fetchedAt)) {
      return {
        data: envelope.data,
        stale: false,
        fetchedAt: new Date(envelope.fetchedAt).toISOString(),
      };
    }

    try {
      const data = await load();
      const fetchedAt = Date.now();

      await this.cacheService.set<CacheEnvelope<T>>(
        key,
        { data, fetchedAt },
        CACHE_TTL.STALE_RETENTION,
      );

      return {
        data,
        stale: false,
        fetchedAt: new Date(fetchedAt).toISOString(),
      };
    } catch (error) {
      if (envelope && isProviderFailure(error)) {
        this.logger.warn(`Serving stale "${key}": provider unavailable`);

        return {
          data: envelope.data,
          stale: true,
          fetchedAt: new Date(envelope.fetchedAt).toISOString(),
        };
      }

      throw error;
    }
  }

  /** getQuote through cached(): falls back to the last quote on 429/outage. */
  async getQuoteWithFallback(
    symbol: string,
  ): Promise<CachedResult<MarketQuote>> {
    const normalized = normalizeSymbol(symbol) ?? symbol.trim().toUpperCase();

    if (isIndianSymbol(normalized)) {
      return this.getIndianQuote(normalized);
    }

    const result = await this.cached(
      `market:quote:last:${normalized}`,
      CACHE_TTL.MARKET_QUOTE,
      () => this.getQuote(normalized),
    );

    return { ...result, data: withCurrency(result.data) };
  }

  /**
   * The quote for display: fresh when Finnhub answers, otherwise the last
   * saved quote marked `stale: true` (404s and unknown symbols still throw).
   */
  async getLatestQuote(symbol: string): Promise<MarketQuote> {
    const { data, stale, fetchedAt } = await this.getQuoteWithFallback(symbol);

    return stale ? { ...data, stale: true, fetchedAt } : data;
  }

  /**
   * NSE/BSE quote, fresh for 15 minutes while NSE is open and until the next
   * open while it is closed. When the provider fails (cloud IPs can be
   * blocked, 429 back-off, outage) the last saved quote is returned with
   * `stale: true` and its time; with nothing saved, 503 "Indian prices are
   * temporarily unavailable". Unknown symbols stay 404.
   */
  private async getIndianQuote(
    symbol: string,
  ): Promise<CachedResult<MarketQuote>> {
    try {
      return await this.cached(
        `market:quote:in:${symbol}`,
        indianQuoteTtlSeconds,
        () => this.indianProvider.getQuote(symbol),
      );
    } catch (error) {
      if (isProviderFailure(error)) {
        this.logger.warn(`No Indian quote for ${symbol}: ${errorMessage(error)}`);

        throw new ServiceUnavailableException(INDIAN_PRICES_UNAVAILABLE);
      }

      throw error;
    }
  }

  /**
   * Live quote in the listing's currency. US symbols: Finnhub, cached 5
   * minutes. NSE/BSE symbols and Indian indices: the Indian provider via
   * getIndianQuote (a saved quote comes back with `stale` and `fetchedAt`).
   */
  async getQuote(symbol: string): Promise<MarketQuote> {
    const normalizedSymbol = normalizeSymbol(symbol);

    if (!normalizedSymbol) {
      throw new NotFoundException('Invalid stock symbol');
    }

    if (isIndianSymbol(normalizedSymbol)) {
      const { data, stale, fetchedAt } =
        await this.getIndianQuote(normalizedSymbol);

      return stale ? { ...data, stale: true, fetchedAt } : data;
    }

    const cacheKey = `market:quote:${normalizedSymbol}`;

    // Check Redis first (quotes saved before currencies existed are USD).
    const cachedQuote = await this.cacheService.get<MarketQuote>(cacheKey);

    if (cachedQuote) {
      return withCurrency(cachedQuote);
    }

    // Redis miss — fetch fresh data from Finnhub.
    const data = await this.request<FinnhubQuoteResponse>('/quote', {
      symbol: normalizedSymbol,
    });

    if (typeof data.c !== 'number' || typeof data.t !== 'number') {
      throw new BadGatewayException(
        'Invalid market data received from provider',
      );
    }

    if (data.c === 0 && data.pc === 0) {
      throw new NotFoundException(
        `No market data found for ${normalizedSymbol}`,
      );
    }

    const quote: MarketQuote = {
      symbol: normalizedSymbol,
      price: data.c,
      change: data.d,
      changePercent: data.dp,
      high: data.h,
      low: data.l,
      open: data.o,
      previousClose: data.pc,
      timestamp: data.t,
      currency: 'USD',
      exchange: 'US',
    };

    // Cache successful quote for 5 minutes.
    await this.cacheService.set(cacheKey, quote, CACHE_TTL.MARKET_QUOTE);

    return quote;
  }

  /**
   * Daily (weekly for 5Y) closes for an NSE/BSE symbol, cached 30 minutes
   * with the usual stale fallback. US symbols use the TradingView widget.
   */
  async getPriceHistory(
    symbol: string,
    range: PriceHistoryRange,
  ): Promise<CachedResult<PriceHistory>> {
    const normalized = normalizeSymbol(symbol);

    if (!normalized) {
      throw new NotFoundException('Invalid stock symbol');
    }

    if (!isIndianSymbol(normalized)) {
      throw new BadRequestException(
        'Price history is only available for NSE and BSE stocks',
      );
    }

    return this.cached(
      `market:history:${normalized}:${range}`,
      CACHE_TTL.PRICE_HISTORY,
      () => this.indianProvider.getHistory(normalized, range),
    );
  }

  /** Company facts for an NSE/BSE symbol. Uncached: ResearchService caches them. */
  async getIndianCompany(symbol: string): Promise<ProviderCompany> {
    return this.indianProvider.getCompany(symbol);
  }

  /** NSE/BSE equities matching a name or ticker. Uncached. */
  async searchIndianSymbols(query: string): Promise<ProviderSearchHit[]> {
    return this.indianProvider.search(query);
  }

  /**
   * Finnhub market news for a category. Uncached: callers cache the
   * normalised result (see NewsService).
   */
  async getMarketNews(
    category: FinnhubNewsCategory,
  ): Promise<FinnhubNewsItem[]> {
    return this.requestList<FinnhubNewsItem>('/news', { category });
  }

  /**
   * Finnhub company news between two dates (YYYY-MM-DD, inclusive).
   * Uncached: callers cache the normalised result (see NewsService).
   */
  async getCompanyNews(
    symbol: string,
    from: string,
    to: string,
  ): Promise<FinnhubNewsItem[]> {
    return this.requestList<FinnhubNewsItem>('/company-news', {
      symbol,
      from,
      to,
    });
  }

  /** Exchange status, e.g. US: open/closed and session. Uncached. */
  async getMarketStatus(exchange = 'US'): Promise<FinnhubMarketStatus> {
    return this.requestObject<FinnhubMarketStatus>('/stock/market-status', {
      exchange,
    });
  }

  /** Company profile; `{}` for an unknown symbol. Uncached. */
  async getCompanyProfile(symbol: string): Promise<FinnhubCompanyProfile> {
    return this.requestObject<FinnhubCompanyProfile>('/stock/profile2', {
      symbol,
    });
  }

  /** Basic financials (all metrics). Uncached. */
  async getBasicFinancials(symbol: string): Promise<FinnhubBasicFinancials> {
    return this.requestObject<FinnhubBasicFinancials>('/stock/metric', {
      symbol,
      metric: 'all',
    });
  }

  /** Monthly analyst recommendation trends, newest first. Uncached. */
  async getRecommendationTrends(
    symbol: string,
  ): Promise<FinnhubRecommendation[]> {
    return this.requestList<FinnhubRecommendation>('/stock/recommendation', {
      symbol,
    });
  }

  /** Peer tickers (usually including the symbol itself). Uncached. */
  async getPeers(symbol: string): Promise<unknown[]> {
    return this.requestList<unknown>('/stock/peers', { symbol });
  }

  /**
   * Earnings calendar between two dates (YYYY-MM-DD, inclusive), for one
   * symbol or, without one, every company. Uncached.
   */
  async getEarningsCalendar(
    from: string,
    to: string,
    symbol?: string,
  ): Promise<FinnhubEarningsItem[]> {
    const data = await this.requestObject<{ earningsCalendar?: unknown }>(
      '/calendar/earnings',
      { from, to, ...(symbol && { symbol }) },
    );

    if (!Array.isArray(data.earningsCalendar)) {
      throw new BadGatewayException(
        'Invalid market data received from provider',
      );
    }

    return data.earningsCalendar as FinnhubEarningsItem[];
  }

  /** Symbol search by name or ticker on US exchanges. Uncached. */
  async searchSymbols(query: string): Promise<FinnhubSymbolSearchItem[]> {
    const data = await this.requestObject<{ result?: unknown }>('/search', {
      q: query,
      exchange: 'US',
    });

    return Array.isArray(data.result)
      ? (data.result as FinnhubSymbolSearchItem[])
      : [];
  }

  private async requestObject<T extends object>(
    path: string,
    params: Record<string, string>,
  ): Promise<T> {
    const data = await this.request<unknown>(path, params);

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      throw new BadGatewayException(
        'Invalid market data received from provider',
      );
    }

    return data as T;
  }

  private async requestList<T>(
    path: string,
    params: Record<string, string>,
  ): Promise<T[]> {
    const data = await this.request<unknown>(path, params);

    if (!Array.isArray(data)) {
      throw new BadGatewayException(
        'Invalid market data received from provider',
      );
    }

    return data as T[];
  }

  /**
   * GET a Finnhub endpoint with the configured API key, at most
   * FINNHUB_LIMITS.MAX_CONCURRENT at a time. A 429 becomes a 429 and pauses
   * further calls for a short cooldown.
   */
  private async request<T>(
    path: string,
    params: Record<string, string>,
  ): Promise<T> {
    return this.limiter.run(() => this.send<T>(path, params));
  }

  private rateLimitError(): HttpException {
    return new HttpException(
      'Market data provider rate limit reached. Please try again in a minute.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private async send<T>(
    path: string,
    params: Record<string, string>,
  ): Promise<T> {
    if (Date.now() < this.rateLimitedUntil) {
      throw this.rateLimitError();
    }

    const url = new URL(`${this.baseUrl}${path}`);

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    url.searchParams.set('token', env.FINNHUB_API_KEY);

    let response: Response;

    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(FINNHUB_LIMITS.REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      if (isTimeout(error)) {
        this.logger.warn(`Finnhub timed out on ${path}`);

        throw new GatewayTimeoutException(
          'The market data provider did not respond in time',
        );
      }

      throw new BadGatewayException(
        'Unable to connect to market data provider',
      );
    }

    if (response.status === 429) {
      this.rateLimitedUntil =
        Date.now() + FINNHUB_LIMITS.RATE_LIMIT_COOLDOWN_MS;
      this.logger.warn(`Finnhub rate limit hit on ${path}`);

      throw this.rateLimitError();
    }

    if (!response.ok) {
      throw new BadGatewayException('Market data provider request failed');
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      if (isTimeout(error)) {
        throw new GatewayTimeoutException(
          'The market data provider did not respond in time',
        );
      }

      throw new BadGatewayException(
        'Invalid response from market data provider',
      );
    }
  }
}
