import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { ConcurrencyLimiter } from '../concurrency-limiter';
import { finiteOrNull, textOrNull } from '../finnhub.types';
import {
  currencyForSymbol,
  exchangeForSymbol,
  isIndianIndex,
  STOCK_SYMBOL_PATTERN,
} from '../market-symbols';

import type {
  ExchangeMarketDataProvider,
  MarketQuote,
  PriceHistory,
  PriceHistoryRange,
  ProviderCompany,
  ProviderSearchHit,
} from './market-data-provider';

export const YAHOO_LIMITS = {
  MAX_CONCURRENT: 4,
  /** First pause after a 429; each further 429 doubles it, up to the max. A success resets it. */
  RATE_LIMIT_COOLDOWN_MS: 15_000,
  RATE_LIMIT_MAX_COOLDOWN_MS: 15 * 60_000,
  REQUEST_TIMEOUT_MS: 8_000,
  SEARCH_MAX_RESULTS: 10,
} as const;

const RANGE_PARAMS: Record<
  PriceHistoryRange,
  { range: string; interval: string }
> = {
  '1M': { range: '1mo', interval: '1d' },
  '3M': { range: '3mo', interval: '1d' },
  '6M': { range: '6mo', interval: '1d' },
  '1Y': { range: '1y', interval: '1d' },
  '5Y': { range: '5y', interval: '1wk' },
};

interface YahooChartMeta {
  currency?: unknown;
  symbol?: unknown;
  regularMarketPrice?: unknown;
  chartPreviousClose?: unknown;
  previousClose?: unknown;
  regularMarketDayHigh?: unknown;
  regularMarketDayLow?: unknown;
  regularMarketTime?: unknown;
  firstTradeDate?: unknown;
  fiftyTwoWeekHigh?: unknown;
  fiftyTwoWeekLow?: unknown;
  longName?: unknown;
  shortName?: unknown;
}

interface YahooChartResult {
  meta?: YahooChartMeta;
  timestamp?: unknown;
  indicators?: { quote?: { open?: unknown; close?: unknown; volume?: unknown }[] };
}

interface YahooChartResponse {
  chart?: { result?: YahooChartResult[] | null; error?: unknown };
}

interface YahooSearchQuote {
  symbol?: unknown;
  shortname?: unknown;
  longname?: unknown;
  quoteType?: unknown;
  typeDisp?: unknown;
  sector?: unknown;
  industry?: unknown;
}

const isTimeout = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === 'TimeoutError' || error.name === 'AbortError');

const numberList = (value: unknown): (number | null)[] =>
  Array.isArray(value) ? value.map(finiteOrNull) : [];

const DAY_SECONDS = 24 * 60 * 60;

/** Sessions in the average-volume figure (about 3 months). */
const VOLUME_SESSIONS = 63;

/** Rounds Yahoo's float noise (1228.800048828125 → 1228.8). */
const round = (value: number, decimals = 4): number =>
  Number(value.toFixed(decimals));

/**
 * NSE (.NS) and BSE (.BO) prices from Yahoo Finance's public chart and
 * search endpoints. Uncached: MarketDataService caches the results.
 */
@Injectable()
export class YahooFinanceProvider implements ExchangeMarketDataProvider {
  readonly name = 'Yahoo Finance';
  private readonly chartUrl = 'https://query1.finance.yahoo.com/v8/finance/chart';
  private readonly searchUrl = 'https://query1.finance.yahoo.com/v1/finance/search';
  private readonly logger = new Logger(YahooFinanceProvider.name);
  private readonly limiter = new ConcurrencyLimiter(YAHOO_LIMITS.MAX_CONCURRENT);
  private rateLimitedUntil = 0;
  /** 429s in a row, for the exponential back-off. */
  private consecutiveRateLimits = 0;

  async getQuote(symbol: string): Promise<MarketQuote> {
    const result = await this.chart(symbol, '1d', '1d');
    const meta = result.meta ?? {};
    const price = finiteOrNull(meta.regularMarketPrice);
    const previousClose =
      finiteOrNull(meta.previousClose) ?? finiteOrNull(meta.chartPreviousClose);

    if (price === null || price <= 0) {
      throw new NotFoundException(`No market data found for ${symbol}`);
    }

    const open = numberList(result.indicators?.quote?.[0]?.open).find(
      (value): value is number => value !== null,
    );
    const change = previousClose ? price - previousClose : 0;

    return {
      symbol,
      price: round(price),
      change: round(change),
      changePercent: previousClose ? round((change / previousClose) * 100) : 0,
      high: round(finiteOrNull(meta.regularMarketDayHigh) ?? price),
      low: round(finiteOrNull(meta.regularMarketDayLow) ?? price),
      open: round(open ?? previousClose ?? price),
      previousClose: round(previousClose ?? price),
      timestamp: finiteOrNull(meta.regularMarketTime) ?? Math.floor(Date.now() / 1000),
      currency: textOrNull(meta.currency)?.toUpperCase() ?? currencyForSymbol(symbol),
      exchange: exchangeForSymbol(symbol),
    };
  }

  async getHistory(
    symbol: string,
    range: PriceHistoryRange,
  ): Promise<PriceHistory> {
    const params = RANGE_PARAMS[range];
    const result = await this.chart(symbol, params.range, params.interval);
    const times = numberList(result.timestamp);
    const closes = numberList(result.indicators?.quote?.[0]?.close);
    const points = times.flatMap((time, index) => {
      const close = closes[index];

      return time !== null && close !== null && close !== undefined && close > 0
        ? [{ time, close: round(close) }]
        : [];
    });

    return {
      symbol,
      currency:
        textOrNull(result.meta?.currency)?.toUpperCase() ??
        currencyForSymbol(symbol),
      range,
      interval: params.interval,
      points,
    };
  }

  /** NSE and BSE equities only. */
  /**
   * One year of daily prices gives the 52-week range, returns and volume; the
   * search entry of the same symbol gives sector and industry. Only the
   * prices are required.
   */
  async getCompany(symbol: string): Promise<ProviderCompany> {
    const [result, entry] = await Promise.all([
      this.chart(symbol, '1y', '1d'),
      this.searchQuotes(symbol)
        .then((quotes) =>
          quotes.find((q) => textOrNull(q.symbol)?.toUpperCase() === symbol),
        )
        .catch(() => undefined),
    ]);
    const meta = result.meta ?? {};
    const price = finiteOrNull(meta.regularMarketPrice);

    if (price === null || price <= 0) {
      throw new NotFoundException(`No market data found for ${symbol}`);
    }

    const times = numberList(result.timestamp);
    const row = result.indicators?.quote?.[0];
    const closes = numberList(row?.close);
    const volumes = numberList(row?.volume)
      .filter((v): v is number => v !== null && v > 0)
      .slice(-VOLUME_SESSIONS);
    const now = finiteOrNull(meta.regularMarketTime) ?? Date.now() / 1000;
    const firstTrade = finiteOrNull(meta.firstTradeDate);

    /** The last close on or before `days` ago; null if it was not listed yet. */
    const changeSince = (days: number): number | null => {
      const target = now - days * DAY_SECONDS;
      let base: number | null = null;

      for (let i = 0; i < times.length; i += 1) {
        const time = times[i];
        const close = closes[i];

        if (time === null || !close || close <= 0) continue;
        if (time > target) {
          // The year of data starts just after the target day: use its first close.
          if (base === null && firstTrade !== null && firstTrade <= target && time - target < 7 * DAY_SECONDS) {
            base = close;
          }
          break;
        }

        base = close;
      }

      return base === null ? null : round((price / base - 1) * 100, 2);
    };

    const positive = (value: unknown): number | null => {
      const n = finiteOrNull(value);

      return n !== null && n > 0 ? round(n) : null;
    };

    return {
      symbol,
      name:
        textOrNull(meta.longName) ??
        textOrNull(entry?.longname) ??
        textOrNull(meta.shortName),
      exchange: exchangeForSymbol(symbol),
      currency:
        textOrNull(meta.currency)?.toUpperCase() ?? currencyForSymbol(symbol),
      sector: textOrNull(entry?.sector),
      industry: textOrNull(entry?.industry),
      firstTradeDate:
        firstTrade === null
          ? null
          : new Date(firstTrade * 1000).toISOString().slice(0, 10),
      week52High: positive(meta.fiftyTwoWeekHigh),
      week52Low: positive(meta.fiftyTwoWeekLow),
      averageVolume:
        volumes.length === 0
          ? null
          : Math.round(volumes.reduce((sum, v) => sum + v, 0) / volumes.length),
      returns: {
        m1: changeSince(30),
        m3: changeSince(91),
        m6: changeSince(182),
        y1: changeSince(365),
      },
    };
  }

  private async searchQuotes(query: string): Promise<YahooSearchQuote[]> {
    const url = new URL(this.searchUrl);

    url.searchParams.set('q', query);
    url.searchParams.set('quotesCount', '20');
    url.searchParams.set('newsCount', '0');
    url.searchParams.set('listsCount', '0');

    const data = await this.request<{ quotes?: unknown }>(url);

    return Array.isArray(data.quotes) ? (data.quotes as YahooSearchQuote[]) : [];
  }

  async search(query: string): Promise<ProviderSearchHit[]> {
    const quotes = await this.searchQuotes(query);
    const hits: ProviderSearchHit[] = [];
    const seen = new Set<string>();

    for (const item of quotes) {
      const symbol = textOrNull(item.symbol)?.toUpperCase();
      const name = textOrNull(item.longname) ?? textOrNull(item.shortname);

      if (!symbol || !name || seen.has(symbol)) continue;
      if (!symbol.endsWith('.NS') && !symbol.endsWith('.BO')) continue;
      if (textOrNull(item.quoteType) !== 'EQUITY') continue;
      if (!STOCK_SYMBOL_PATTERN.test(symbol)) continue;

      seen.add(symbol);
      hits.push({
        symbol,
        name,
        exchange: exchangeForSymbol(symbol),
        type: textOrNull(item.typeDisp) ?? 'Equity',
      });
    }

    return hits.slice(0, YAHOO_LIMITS.SEARCH_MAX_RESULTS);
  }

  private async chart(
    symbol: string,
    range: string,
    interval: string,
  ): Promise<YahooChartResult> {
    if (!isIndianIndex(symbol) && !STOCK_SYMBOL_PATTERN.test(symbol)) {
      throw new NotFoundException('Invalid stock symbol');
    }

    const url = new URL(`${this.chartUrl}/${encodeURIComponent(symbol)}`);

    url.searchParams.set('range', range);
    url.searchParams.set('interval', interval);

    const data = await this.request<YahooChartResponse>(url, symbol);
    const result = data.chart?.result?.[0];

    if (!result || typeof result !== 'object') {
      throw new NotFoundException(`No market data found for ${symbol}`);
    }

    return result;
  }

  private request<T>(url: URL, symbol?: string): Promise<T> {
    return this.limiter.run(() => this.send<T>(url, symbol));
  }

  private rateLimitError(): HttpException {
    return new HttpException(
      'Market data provider rate limit reached. Please try again in a minute.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private async send<T>(url: URL, symbol?: string): Promise<T> {
    if (Date.now() < this.rateLimitedUntil) throw this.rateLimitError();

    let response: Response;

    try {
      response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(YAHOO_LIMITS.REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      if (isTimeout(error)) {
        this.logger.warn(`Yahoo timed out on ${url.pathname}`);

        throw new GatewayTimeoutException(
          'The market data provider did not respond in time',
        );
      }

      throw new BadGatewayException('Unable to connect to market data provider');
    }

    if (response.status === 429) {
      const pause = Math.min(
        YAHOO_LIMITS.RATE_LIMIT_COOLDOWN_MS * 2 ** this.consecutiveRateLimits,
        YAHOO_LIMITS.RATE_LIMIT_MAX_COOLDOWN_MS,
      );

      this.consecutiveRateLimits += 1;
      this.rateLimitedUntil = Date.now() + pause;
      this.logger.warn(
        `Yahoo rate limit hit on ${url.pathname}; pausing ${Math.round(pause / 1000)} s`,
      );

      throw this.rateLimitError();
    }

    if (response.ok) this.consecutiveRateLimits = 0;

    if (response.status === 404 && symbol) {
      throw new NotFoundException(`No market data found for ${symbol}`);
    }

    if (!response.ok) {
      throw new BadGatewayException('Market data provider request failed');
    }

    try {
      const data = (await response.json()) as unknown;

      if (typeof data !== 'object' || data === null) {
        throw new Error('Not an object');
      }

      return data as T;
    } catch (error) {
      if (isTimeout(error)) {
        throw new GatewayTimeoutException(
          'The market data provider did not respond in time',
        );
      }

      throw new BadGatewayException('Invalid response from market data provider');
    }
  }
}
