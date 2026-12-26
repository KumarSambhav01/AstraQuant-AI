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
  /** Unix seconds from Finnhub. */
  timestamp: number;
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
