/** Mirrors backend MarketStatusResponse (GET /markets/overview). */
export interface MarketStatus {
  exchange: string;
  isOpen: boolean;
  /** "pre-market", "regular", "post-market" or null. */
  session: string | null;
  holiday: string | null;
  timezone: string | null;
  asOf: string | null;
  stale: boolean;
}

/** One ETF or stock quote. Null fields mean the quote is unavailable. */
export interface InstrumentQuote {
  symbol: string;
  name: string;
  /** Index an ETF tracks (ETFs only). */
  tracks: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  /** Currency of price and change (index points: the index's currency). */
  currency: string;
  asOf: string | null;
  stale: boolean;
}

export interface MarketMovers {
  universeLabel: string;
  universe: string[];
  gainers: InstrumentQuote[];
  losers: InstrumentQuote[];
  unavailableSymbols: string[];
}

export interface MarketOverview {
  status: MarketStatus | null;
  etfs: InstrumentQuote[];
  /** NIFTY 50 (^NSEI) and SENSEX (^BSESN), in points. */
  indices: InstrumentQuote[];
  movers: MarketMovers;
  stale: boolean;
}

export type EarningsReason = "large-cap" | "holding" | "watchlist";

export interface EarningsEvent {
  symbol: string;
  name: string | null;
  date: string;
  /** "bmo", "amc", "dmh" or null. */
  hour: string | null;
  quarter: number | null;
  year: number | null;
  epsEstimate: number | null;
  revenueEstimate: number | null;
  reasons: EarningsReason[];
}

export interface EarningsCalendar {
  from: string;
  to: string;
  items: EarningsEvent[];
  symbolsTracked: number;
  stale: boolean;
  fetchedAt: string;
}
