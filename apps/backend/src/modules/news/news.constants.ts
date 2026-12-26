export enum NewsCategory {
  GENERAL = 'general',
  FOREX = 'forex',
  CRYPTO = 'crypto',
  MERGER = 'merger',
}

export const NEWS_PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 50,
} as const;

export const NEWS_LIMITS = {
  /** Company news window, in days back from today. */
  COMPANY_NEWS_DAYS: 7,
  /** Watchlist + holdings symbols fetched for the "For you" feed. */
  FOR_YOU_MAX_SYMBOLS: 10,
  /** Newest articles kept per category or symbol feed. */
  MAX_ITEMS_PER_FEED: 100,
} as const;

export const NEWS_SYMBOL_PATTERN = /^[A-Z0-9.&-]+$/;

export const INDIAN_NEWS_UNAVAILABLE =
  'News is not available for Indian stocks yet.';

export const newsCacheKey = {
  market: (category: NewsCategory) => `news:market:${category}`,
  company: (symbol: string) => `news:company:${symbol}`,
};
