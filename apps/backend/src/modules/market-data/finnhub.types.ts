/**
 * Raw Finnhub responses. Every field is `unknown` on purpose: callers
 * validate before use, because the provider omits fields freely.
 */

export interface FinnhubMarketStatus {
  exchange?: unknown;
  holiday?: unknown;
  isOpen?: unknown;
  session?: unknown;
  t?: unknown;
  timezone?: unknown;
}

export interface FinnhubCompanyProfile {
  country?: unknown;
  currency?: unknown;
  exchange?: unknown;
  finnhubIndustry?: unknown;
  ipo?: unknown;
  logo?: unknown;
  marketCapitalization?: unknown;
  name?: unknown;
  shareOutstanding?: unknown;
  ticker?: unknown;
  weburl?: unknown;
}

export interface FinnhubBasicFinancials {
  metric?: Record<string, unknown> | null;
}

export interface FinnhubRecommendation {
  period?: unknown;
  strongBuy?: unknown;
  buy?: unknown;
  hold?: unknown;
  sell?: unknown;
  strongSell?: unknown;
}

export interface FinnhubEarningsItem {
  symbol?: unknown;
  date?: unknown;
  hour?: unknown;
  quarter?: unknown;
  year?: unknown;
  epsEstimate?: unknown;
  epsActual?: unknown;
  revenueEstimate?: unknown;
  revenueActual?: unknown;
}

export interface FinnhubSymbolSearchItem {
  description?: unknown;
  displaySymbol?: unknown;
  symbol?: unknown;
  type?: unknown;
}

/** A value read through MarketDataService.cached(). */
export interface CachedResult<T> {
  data: T;
  /** true when the provider failed and this is the last good copy. */
  stale: boolean;
  /** When the data was fetched from the provider (ISO). */
  fetchedAt: string;
}

/** Number or null (NaN, Infinity and non-numbers become null). */
export const finiteOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** Trimmed non-empty string or null. */
export const textOrNull = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
