export enum AlertDirection {
  ABOVE = 'above',
  BELOW = 'below',
}

export enum AlertStatus {
  ACTIVE = 'active',
  TRIGGERED = 'triggered',
}

export const ALERT_LIMITS = {
  MAX_ACTIVE_PER_USER: 20,
  /** GET /alerts returns at most this many, newest first. */
  MAX_LISTED: 100,
  TARGET_PRICE_DECIMALS: 6,
} as const;

export const ALERT_CHECK = {
  /** Scheduled check of every active alert. */
  INTERVAL_MS: 5 * 60 * 1000,
  /** First check after the server starts (or wakes up). */
  STARTUP_DELAY_MS: 10 * 1000,
  /**
   * Distinct symbols quoted per run, least recently checked first. Keeps one
   * run well inside Finnhub's free quota (60 calls/min) even with many users.
   */
  MAX_SYMBOLS_PER_RUN: 30,
  /** Quotes in flight at once during a run (MarketDataService also caps at 4). */
  CONCURRENCY: 2,
} as const;

export const ALERT_NOTIFICATION_TITLE = (symbol: string) =>
  `${symbol} price alert`;
