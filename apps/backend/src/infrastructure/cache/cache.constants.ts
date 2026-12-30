export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export const CACHE_TTL = {
  MARKET_QUOTE: 300,
  NEWS: 600,
  /** Market open/closed status. */
  MARKET_STATUS: 60,
  /** Company profile and peers change rarely. */
  COMPANY_PROFILE: 24 * 60 * 60,
  COMPANY_PEERS: 24 * 60 * 60,
  /** Basic financials (key metrics). */
  COMPANY_METRICS: 6 * 60 * 60,
  /** Analyst recommendation trends (monthly data). */
  COMPANY_RECOMMENDATIONS: 12 * 60 * 60,
  EARNINGS_CALENDAR: 6 * 60 * 60,
  /** NSE/BSE company facts: the 52-week range and returns move daily. */
  INDIAN_COMPANY: 3 * 60 * 60,
  SYMBOL_SEARCH: 24 * 60 * 60,
  /** NSE/BSE daily closes for the stock page chart. */
  PRICE_HISTORY: 30 * 60,
  /** Last good exchange rates, kept as a fallback when the provider is down. */
  EXCHANGE_RATES_RETENTION: 30 * 24 * 60 * 60,
  /** AI research brief per symbol. */
  RESEARCH_BRIEF: 6 * 60 * 60,
  /**
   * How long the last good provider response is kept to serve as stale data
   * when Finnhub rate-limits or fails.
   */
  STALE_RETENTION: 7 * 24 * 60 * 60,
} as const;
