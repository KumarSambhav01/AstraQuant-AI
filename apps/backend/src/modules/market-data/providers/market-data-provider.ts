import type { StockExchange } from '../market-symbols';

/** A quote in the listing's own currency. */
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
  /** ISO 4217 code of every price in this quote, e.g. "USD", "INR". */
  currency: string;
  exchange: StockExchange;
  /** Set by getLatestQuote when the provider failed and this is the last saved quote. */
  stale?: boolean;
  /** With `stale`: when that quote was fetched (ISO). */
  fetchedAt?: string;
}

export const PRICE_HISTORY_RANGES = ['1M', '3M', '6M', '1Y', '5Y'] as const;

export type PriceHistoryRange = (typeof PRICE_HISTORY_RANGES)[number];

export interface PriceHistoryPoint {
  /** Unix seconds. */
  time: number;
  close: number;
}

export interface PriceHistory {
  symbol: string;
  currency: string;
  range: PriceHistoryRange;
  /** "1d" or "1wk". */
  interval: string;
  points: PriceHistoryPoint[];
}

export interface ProviderSearchHit {
  symbol: string;
  name: string;
  exchange: StockExchange;
  type: string | null;
}

/** What the provider knows about a company besides its quote. Missing = null. */
export interface ProviderCompany {
  symbol: string;
  name: string | null;
  exchange: StockExchange;
  currency: string;
  sector: string | null;
  industry: string | null;
  /** First trading day the provider has (YYYY-MM-DD). */
  firstTradeDate: string | null;
  week52High: number | null;
  week52Low: number | null;
  /** Mean daily shares traded over up to 63 sessions (about 3 months). */
  averageVolume: number | null;
  /** Percent change to the latest price; null when it traded for less time. */
  returns: { m1: number | null; m3: number | null; m6: number | null; y1: number | null };
}

/**
 * A market-data source for one group of exchanges. MarketDataService routes
 * symbols to it, so the source can be swapped without touching callers.
 * Implementations throw Nest HTTP exceptions: 404 unknown symbol, 429 rate
 * limit, 502 bad answer, 504 timeout.
 */
export interface ExchangeMarketDataProvider {
  readonly name: string;
  getQuote(symbol: string): Promise<MarketQuote>;
  getHistory(symbol: string, range: PriceHistoryRange): Promise<PriceHistory>;
  search(query: string): Promise<ProviderSearchHit[]>;
  getCompany(symbol: string): Promise<ProviderCompany>;
}

/** Injection token of the NSE/BSE provider. */
export const INDIAN_MARKET_PROVIDER = Symbol('INDIAN_MARKET_PROVIDER');
