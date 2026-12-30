import {
  finiteOrNull,
  textOrNull,
  type FinnhubBasicFinancials,
  type FinnhubCompanyProfile,
  type FinnhubEarningsItem,
  type FinnhubRecommendation,
  type FinnhubSymbolSearchItem,
} from '../market-data';

import type {
  CompanyProfileResponse,
  KeyMetricsResponse,
  NextEarningsResponse,
  RecommendationTrendResponse,
  SymbolSearchResultResponse,
} from './dto/research-response.dto';
import { RESEARCH_LIMITS, RESEARCH_SYMBOL_PATTERN } from './research.constants';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EARNINGS_HOURS = new Set(['bmo', 'amc', 'dmh']);

const httpUrlOrNull = (value: unknown): string | null => {
  const text = textOrNull(value);

  if (!text) return null;

  try {
    const url = new URL(text);

    return url.protocol === 'https:' || url.protocol === 'http:' ? text : null;
  } catch {
    return null;
  }
};

/** null for an unknown symbol (Finnhub answers `{}`). */
export function normalizeProfile(
  raw: FinnhubCompanyProfile,
): CompanyProfileResponse | null {
  const name = textOrNull(raw.name);

  if (!name) return null;

  return {
    name,
    exchange: textOrNull(raw.exchange),
    country: textOrNull(raw.country),
    currency: textOrNull(raw.currency),
    industry: textOrNull(raw.finnhubIndustry),
    ipo: textOrNull(raw.ipo),
    marketCapitalization: finiteOrNull(raw.marketCapitalization),
    shareOutstanding: finiteOrNull(raw.shareOutstanding),
    logo: httpUrlOrNull(raw.logo),
    website: httpUrlOrNull(raw.weburl),
  };
}

/** Report field ← Finnhub metric keys, first non-null wins. */
const METRIC_SOURCES: Record<
  Exclude<keyof KeyMetricsResponse, 'week52HighDate' | 'week52LowDate'>,
  string[]
> = {
  marketCapitalization: ['marketCapitalization'],
  peTTM: ['peTTM', 'peBasicExclExtraTTM'],
  forwardPE: ['forwardPE'],
  pb: ['pb', 'pbQuarterly', 'pbAnnual'],
  psTTM: ['psTTM'],
  epsTTM: ['epsTTM', 'epsBasicExclExtraItemsTTM'],
  dividendYield: ['currentDividendYieldTTM', 'dividendYieldIndicatedAnnual'],
  beta: ['beta'],
  week52High: ['52WeekHigh'],
  week52Low: ['52WeekLow'],
  revenueGrowthTTMYoy: ['revenueGrowthTTMYoy'],
  epsGrowthTTMYoy: ['epsGrowthTTMYoy'],
  grossMarginTTM: ['grossMarginTTM'],
  netProfitMarginTTM: ['netProfitMarginTTM'],
  roeTTM: ['roeTTM'],
  currentRatio: ['currentRatioQuarterly', 'currentRatioAnnual'],
  debtToEquity: [
    'totalDebt/totalEquityQuarterly',
    'totalDebt/totalEquityAnnual',
  ],
  averageVolume10Day: ['10DayAverageTradingVolume'],
};

/** null when Finnhub has none of the metrics we show. */
export function normalizeMetrics(
  raw: FinnhubBasicFinancials,
): KeyMetricsResponse | null {
  const metric = raw.metric ?? {};
  const values = {} as Record<keyof typeof METRIC_SOURCES, number | null>;
  let found = false;

  for (const [field, keys] of Object.entries(METRIC_SOURCES)) {
    const value =
      keys.map((key) => finiteOrNull(metric[key])).find((v) => v !== null) ??
      null;

    values[field as keyof typeof METRIC_SOURCES] = value;
    found ||= value !== null;
  }

  if (!found) return null;

  const date = (key: string) => {
    const text = textOrNull(metric[key]);

    return text && DATE_PATTERN.test(text) ? text : null;
  };

  return {
    ...values,
    week52HighDate: date('52WeekHighDate'),
    week52LowDate: date('52WeekLowDate'),
  };
}

const count = (value: unknown): number => {
  const n = finiteOrNull(value);

  return n !== null && n >= 0 ? Math.round(n) : 0;
};

/** Newest first, at most RECOMMENDATION_MONTHS rows with a valid period. */
export function normalizeRecommendations(
  raw: readonly FinnhubRecommendation[],
): RecommendationTrendResponse[] {
  return raw
    .map((row) => ({
      period: textOrNull(row.period) ?? '',
      strongBuy: count(row.strongBuy),
      buy: count(row.buy),
      hold: count(row.hold),
      sell: count(row.sell),
      strongSell: count(row.strongSell),
    }))
    .filter((row) => DATE_PATTERN.test(row.period))
    .sort((a, b) => b.period.localeCompare(a.period))
    .slice(0, RESEARCH_LIMITS.RECOMMENDATION_MONTHS);
}

/** Valid, unique tickers other than the company itself. */
export function normalizePeers(
  raw: readonly unknown[],
  symbol: string,
): string[] {
  const peers = new Set<string>();

  for (const value of raw) {
    const peer = textOrNull(value)?.toUpperCase();

    if (peer && peer !== symbol && RESEARCH_SYMBOL_PATTERN.test(peer)) {
      peers.add(peer);
    }
  }

  return [...peers].slice(0, RESEARCH_LIMITS.PEERS_MAX);
}

/** Upcoming earnings rows, soonest first. */
export function normalizeUpcomingEarnings(
  raw: readonly FinnhubEarningsItem[],
  symbol: string,
): NextEarningsResponse[] {
  const rows: NextEarningsResponse[] = [];

  for (const item of raw) {
    const date = textOrNull(item.date);
    const itemSymbol = textOrNull(item.symbol)?.toUpperCase();

    if (!date || !DATE_PATTERN.test(date)) continue;
    if (itemSymbol && itemSymbol !== symbol) continue;

    const hour = textOrNull(item.hour)?.toLowerCase() ?? null;

    rows.push({
      date,
      hour: hour && EARNINGS_HOURS.has(hour) ? hour : null,
      quarter: finiteOrNull(item.quarter),
      year: finiteOrNull(item.year),
      epsEstimate: finiteOrNull(item.epsEstimate),
      revenueEstimate: finiteOrNull(item.revenueEstimate),
    });
  }

  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Valid US tickers with a name, deduped, an exact ticker match first, at
 * most SEARCH_MAX_RESULTS.
 */
export function normalizeSearchResults(
  raw: readonly FinnhubSymbolSearchItem[],
  query: string,
): SymbolSearchResultResponse[] {
  const seen = new Set<string>();
  const results: SymbolSearchResultResponse[] = [];

  for (const item of raw) {
    const symbol = textOrNull(item.symbol)?.toUpperCase();
    const name = textOrNull(item.description);

    if (!symbol || !name || seen.has(symbol)) continue;
    if (!RESEARCH_SYMBOL_PATTERN.test(symbol)) continue;

    seen.add(symbol);
    results.push({
      symbol,
      name,
      type: textOrNull(item.type),
      exchange: 'US',
      currency: 'USD',
    });
  }

  const exact = query.toUpperCase();
  const index = results.findIndex((r) => r.symbol === exact);

  if (index > 0) {
    results.unshift(...results.splice(index, 1));
  }

  return results.slice(0, RESEARCH_LIMITS.SEARCH_MAX_RESULTS);
}

/**
 * US and Indian results in one list, at most SEARCH_MAX_RESULTS: an exact
 * ticker first ("kross" also means KROSS.NS), then names that start with the
 * query, then the rest. Within each step the two markets alternate.
 */
export function mergeSearchResults(
  us: readonly SymbolSearchResultResponse[],
  india: readonly SymbolSearchResultResponse[],
  query: string,
): SymbolSearchResultResponse[] {
  const merged: SymbolSearchResultResponse[] = [];
  const seen = new Set<string>();
  const push = (item: SymbolSearchResultResponse | undefined) => {
    if (item && !seen.has(item.symbol)) {
      seen.add(item.symbol);
      merged.push(item);
    }
  };
  const exact = query.toUpperCase();

  const text = query.toLowerCase();
  const all: SymbolSearchResultResponse[] = [];

  for (let i = 0; i < Math.max(us.length, india.length); i += 1) {
    if (us[i]) all.push(us[i]);
    if (india[i]) all.push(india[i]);
  }

  push(all.find((r) => r.symbol === exact));
  all.filter((r) => r.symbol.replace(/\.(NS|BO)$/, '') === exact).forEach(push);
  all.filter((r) => r.name.toLowerCase().startsWith(text)).forEach(push);
  all.forEach(push);

  return merged.slice(0, RESEARCH_LIMITS.SEARCH_MAX_RESULTS);
}
