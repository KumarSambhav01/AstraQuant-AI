export type StockExchange = "US" | "NSE" | "BSE";

export const PRICE_HISTORY_RANGES = ["1M", "3M", "6M", "1Y", "5Y"] as const;

export type PriceHistoryRange = (typeof PRICE_HISTORY_RANGES)[number];

/** GET /stocks/:symbol/history (NSE/BSE only). */
export interface PriceHistory {
  symbol: string;
  currency: string;
  range: PriceHistoryRange;
  interval: string;
  points: { time: number; close: number }[];
  stale: boolean;
  fetchedAt: string;
}

/** Mirrors backend MarketQuote (GET /stocks/:symbol, GET /market-data/quote/:symbol). */
export interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  /** Unix seconds from the provider. */
  timestamp: number;
  /** ISO 4217 code of every price in this quote: USD for US, INR for NSE/BSE. */
  currency: string;
  exchange: StockExchange;
  /** true when the provider failed and this is the last saved quote. */
  stale?: boolean;
  /** With `stale`: when that quote was fetched (ISO). */
  fetchedAt?: string;
}

/** A watchlist document as serialised by the backend (GET/POST /watchlists). */
export interface WatchlistItem {
  _id: string;
  userId: string;
  symbol: string;
  createdAt: string;
  updatedAt: string;
}
