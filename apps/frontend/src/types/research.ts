import type { StockExchange } from "./market";

/** US (Finnhub) and NSE/BSE listings, merged by the backend. */
export interface SymbolSearchResult {
  symbol: string;
  name: string;
  type: string | null;
  exchange: StockExchange;
  currency: string;
}

export interface SymbolSearchResponse {
  query: string;
  results: SymbolSearchResult[];
  stale: boolean;
  /** "US" and/or "IN" when that market's search failed. */
  unavailableMarkets: string[];
}

export interface CompanyProfile {
  name: string;
  exchange: string | null;
  country: string | null;
  currency: string | null;
  industry: string | null;
  ipo: string | null;
  /** Millions, in the profile currency. */
  marketCapitalization: number | null;
  /** Millions of shares. */
  shareOutstanding: number | null;
  logo: string | null;
  website: string | null;
}

export interface KeyMetrics {
  marketCapitalization: number | null;
  peTTM: number | null;
  forwardPE: number | null;
  pb: number | null;
  psTTM: number | null;
  epsTTM: number | null;
  dividendYield: number | null;
  beta: number | null;
  week52High: number | null;
  week52HighDate: string | null;
  week52Low: number | null;
  week52LowDate: string | null;
  revenueGrowthTTMYoy: number | null;
  epsGrowthTTMYoy: number | null;
  grossMarginTTM: number | null;
  netProfitMarginTTM: number | null;
  roeTTM: number | null;
  currentRatio: number | null;
  debtToEquity: number | null;
  averageVolume10Day: number | null;
}

export interface RecommendationTrend {
  period: string;
  strongBuy: number;
  buy: number;
  hold: number;
  sell: number;
  strongSell: number;
}

export interface NextEarnings {
  date: string;
  hour: string | null;
  quarter: number | null;
  year: number | null;
  epsEstimate: number | null;
  revenueEstimate: number | null;
}

export type ReportPart = "profile" | "metrics" | "recommendations" | "peers" | "nextEarnings";

/** Mirrors backend CompanyReportResponse (GET /research/:symbol). */
export interface CompanyReport {
  symbol: string;
  profile: CompanyProfile | null;
  metrics: KeyMetrics | null;
  /** Newest first. */
  recommendations: RecommendationTrend[] | null;
  peers: string[] | null;
  nextEarnings: NextEarnings | null;
  /** Parts that failed to load (they are null). */
  unavailable: ReportPart[];
  stale: boolean;
  fetchedAt: string | null;
}

export interface ResearchBrief {
  symbol: string;
  /** Markdown. */
  content: string;
  generatedAt: string;
  cached: boolean;
  newsCount: number;
  newsAvailable: boolean;
}

/** GET /research/india/:symbol: an NSE/BSE company. Percentages are price changes; null = not listed that long. */
export interface IndianCompany {
  symbol: string;
  name: string | null;
  exchange: StockExchange;
  currency: string;
  sector: string | null;
  industry: string | null;
  firstTradeDate: string | null;
  week52High: number | null;
  week52Low: number | null;
  averageVolume: number | null;
  returns: { m1: number | null; m3: number | null; m6: number | null; y1: number | null };
  stale: boolean;
  fetchedAt: string;
}
