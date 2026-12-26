import {
  BadGatewayException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { env } from '@astraquant/shared-config';

import { CacheService, CACHE_TTL } from '../../infrastructure/cache';

export interface MarketQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  timestamp: number;
}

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

  constructor(private readonly cacheService: CacheService) {}

  async getQuote(symbol: string): Promise<MarketQuote> {
    const normalizedSymbol = symbol.trim().toUpperCase();

    if (!normalizedSymbol || !/^[A-Z0-9.-]+$/.test(normalizedSymbol)) {
      throw new NotFoundException('Invalid stock symbol');
    }

    const cacheKey = `market:quote:${normalizedSymbol}`;

    // Check Redis first.
    const cachedQuote = await this.cacheService.get<MarketQuote>(cacheKey);

    if (cachedQuote) {
      return cachedQuote;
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
    };

    // Cache successful quote for 5 minutes.
    await this.cacheService.set(cacheKey, quote, CACHE_TTL.MARKET_QUOTE);

    return quote;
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

  /** GET a Finnhub endpoint with the configured API key. */
  private async request<T>(
    path: string,
    params: Record<string, string>,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    url.searchParams.set('token', env.FINNHUB_API_KEY);

    let response: Response;

    try {
      response = await fetch(url);
    } catch {
      throw new BadGatewayException(
        'Unable to connect to market data provider',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException('Market data provider request failed');
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException(
        'Invalid response from market data provider',
      );
    }
  }
}
