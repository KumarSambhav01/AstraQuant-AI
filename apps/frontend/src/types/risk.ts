/** Mirrors backend risk-response.dto.ts. Money, percents and beta are decimal strings. */

export type ConcentrationLevel = "low" | "medium" | "high";

export interface IndustryExposure {
  industry: string;
  marketValue: string;
  percent: string;
  symbols: string[];
}

export interface PortfolioRisk {
  /** Always USD: every holding is converted before weights are computed. */
  currency: string;
  currencyNote: string | null;
  unconvertedSymbols: string[];
  /** Value of holdings with a live price. */
  pricedValue: string;
  largestHolding: {
    symbol: string;
    marketValue: string;
    percent: string;
    /** Scenario: this holding alone moves by this percent (e.g. "-10.00"). */
    dropPercent: string;
    /** Resulting move of the priced portfolio, from the exact weight. */
    portfolioChangePercent: string;
  } | null;
  /** HHI on a 0–10,000 scale. */
  concentration: { hhi: number; level: ConcentrationLevel; effectiveHoldings: string } | null;
  industries: IndustryExposure[];
  beta: { value: string; coveredValue: string; coveragePercent: string } | null;
  marketDrop: {
    marketChangePercent: string;
    estimatedChangePercent: string;
    estimatedChangeValue: string;
    coveredValue: string;
    coveragePercent: string;
  } | null;
  coverage: {
    holdingsCount: number;
    pricedCount: number;
    unpricedSymbols: string[];
    missingBetaSymbols: string[];
    missingIndustrySymbols: string[];
  };
  stale: boolean;
  asOf: string;
}
