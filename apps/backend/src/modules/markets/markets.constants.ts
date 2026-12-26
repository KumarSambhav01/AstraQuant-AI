export interface MarketInstrument {
  symbol: string;
  name: string;
}

/**
 * Exchange-traded funds used as a market snapshot. They are ETFs that track
 * an index, not the index itself, and are labelled that way everywhere.
 */
export const MARKET_ETFS: readonly (MarketInstrument & { tracks: string })[] = [
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', tracks: 'S&P 500' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', tracks: 'Nasdaq-100' },
  {
    symbol: 'DIA',
    name: 'SPDR Dow Jones Industrial Average ETF Trust',
    tracks: 'Dow Jones Industrial Average',
  },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF', tracks: 'Russell 2000' },
];

/** Indian indices (the index itself, quoted in points by the Indian provider). */
export const INDIAN_INDICES: readonly MarketInstrument[] = [
  { symbol: '^NSEI', name: 'NIFTY 50' },
  { symbol: '^BSESN', name: 'SENSEX' },
];

/**
 * Fixed list of 20 large US companies. Movers are computed among these only
 * (the free data plan has no market-wide screener).
 */
export const LARGE_CAP_UNIVERSE: readonly MarketInstrument[] = [
  { symbol: 'AAPL', name: 'Apple' },
  { symbol: 'MSFT', name: 'Microsoft' },
  { symbol: 'NVDA', name: 'NVIDIA' },
  { symbol: 'AMZN', name: 'Amazon' },
  { symbol: 'GOOGL', name: 'Alphabet (Class A)' },
  { symbol: 'META', name: 'Meta Platforms' },
  { symbol: 'TSLA', name: 'Tesla' },
  { symbol: 'BRK.B', name: 'Berkshire Hathaway (Class B)' },
  { symbol: 'AVGO', name: 'Broadcom' },
  { symbol: 'JPM', name: 'JPMorgan Chase' },
  { symbol: 'LLY', name: 'Eli Lilly' },
  { symbol: 'V', name: 'Visa' },
  { symbol: 'UNH', name: 'UnitedHealth Group' },
  { symbol: 'XOM', name: 'Exxon Mobil' },
  { symbol: 'WMT', name: 'Walmart' },
  { symbol: 'MA', name: 'Mastercard' },
  { symbol: 'JNJ', name: 'Johnson & Johnson' },
  { symbol: 'PG', name: 'Procter & Gamble' },
  { symbol: 'HD', name: 'Home Depot' },
  { symbol: 'COST', name: 'Costco' },
];

export const MARKETS_LIMITS = {
  /** Gainers and losers shown each. */
  MOVERS_COUNT: 5,
  /** Earnings calendar window, today included. */
  EARNINGS_DAYS: 14,
} as const;

export enum EarningsReason {
  LARGE_CAP = 'large-cap',
  HOLDING = 'holding',
  WATCHLIST = 'watchlist',
}

export const marketsCacheKey = {
  status: (exchange: string) => `market:status:${exchange}`,
  earnings: (from: string, to: string) => `market:earnings:${from}:${to}`,
};
