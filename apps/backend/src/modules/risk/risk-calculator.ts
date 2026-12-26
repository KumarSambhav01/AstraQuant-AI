import type { Decimal } from 'decimal.js';

import { toDecimal } from '../portfolio/portfolio-decimal';

import {
  ConcentrationLevel,
  RISK_CONCENTRATION_THRESHOLDS,
  RISK_HOLDING_DROP_PERCENT,
  RISK_MARKET_DROP_PERCENT,
  UNCLASSIFIED_INDUSTRY,
} from './risk.constants';

/**
 * Pure portfolio risk maths: no database, no HTTP. All weights use the
 * value of holdings that have a live price; a holding without a price is
 * excluded and listed. There is no volatility figure: we have no price
 * history, only today's quotes and Finnhub's published beta.
 */

export interface RiskHoldingInput {
  symbol: string;
  /** Decimal string, null when the holding has no live price. */
  marketValue: string | null;
}

export interface RiskSymbolInfo {
  industry: string | null;
  /** Finnhub beta vs the S&P 500, null when unknown. */
  beta: number | null;
}

export interface IndustryExposure {
  industry: string;
  value: Decimal;
  percent: Decimal;
  symbols: string[];
}

export interface RiskAnalysis {
  holdingsCount: number;
  pricedCount: number;
  pricedValue: Decimal;
  unpricedSymbols: string[];
  missingBetaSymbols: string[];
  missingIndustrySymbols: string[];
  largestHolding: {
    symbol: string;
    value: Decimal;
    percent: Decimal;
    /** Scenario: this holding alone moves by dropPercent… */
    dropPercent: Decimal;
    /** …so the priced portfolio moves by weight × dropPercent. */
    portfolioChangePercent: Decimal;
  } | null;
  /** Herfindahl-Hirschman index on a 0–10,000 scale. */
  concentration: {
    hhi: Decimal;
    level: ConcentrationLevel;
    effectiveHoldings: Decimal;
  } | null;
  industries: IndustryExposure[];
  beta: {
    value: Decimal;
    coveredValue: Decimal;
    coveragePercent: Decimal;
  } | null;
  marketDrop: {
    marketChangePercent: Decimal;
    estimatedChangePercent: Decimal;
    estimatedChangeValue: Decimal;
    coveredValue: Decimal;
    coveragePercent: Decimal;
  } | null;
}

const HUNDRED = 100;

export function concentrationLevel(hhi: Decimal): ConcentrationLevel {
  if (hhi.lessThan(RISK_CONCENTRATION_THRESHOLDS.MEDIUM)) {
    return ConcentrationLevel.LOW;
  }

  return hhi.lessThanOrEqualTo(RISK_CONCENTRATION_THRESHOLDS.HIGH)
    ? ConcentrationLevel.MEDIUM
    : ConcentrationLevel.HIGH;
}

export function analyzeRisk(
  holdings: readonly RiskHoldingInput[],
  info: ReadonlyMap<string, RiskSymbolInfo>,
): RiskAnalysis {
  const priced: { symbol: string; value: Decimal }[] = [];
  const unpricedSymbols: string[] = [];

  for (const holding of holdings) {
    const value =
      holding.marketValue === null ? null : toDecimal(holding.marketValue);

    if (value === null || !value.isFinite() || value.lessThanOrEqualTo(0)) {
      unpricedSymbols.push(holding.symbol);
    } else {
      priced.push({ symbol: holding.symbol, value });
    }
  }

  const pricedValue = priced.reduce(
    (sum, h) => sum.plus(h.value),
    toDecimal(0),
  );
  const result: RiskAnalysis = {
    holdingsCount: holdings.length,
    pricedCount: priced.length,
    pricedValue,
    unpricedSymbols,
    missingBetaSymbols: [],
    missingIndustrySymbols: [],
    largestHolding: null,
    concentration: null,
    industries: [],
    beta: null,
    marketDrop: null,
  };

  if (priced.length === 0) {
    return result;
  }

  const weight = (value: Decimal) => value.dividedBy(pricedValue);

  // Largest holding (ties: alphabetical, so the answer is stable).
  const largest = [...priced].sort(
    (a, b) => b.value.comparedTo(a.value) || a.symbol.localeCompare(b.symbol),
  )[0];

  const largestDrop = toDecimal(RISK_HOLDING_DROP_PERCENT);

  result.largestHolding = {
    symbol: largest.symbol,
    value: largest.value,
    percent: weight(largest.value).times(HUNDRED),
    dropPercent: largestDrop,
    portfolioChangePercent: weight(largest.value).times(largestDrop),
  };

  // HHI = Σ (weight in %)², 10,000 for a single holding.
  const hhi = priced.reduce(
    (sum, h) => sum.plus(weight(h.value).times(HUNDRED).pow(2)),
    toDecimal(0),
  );

  result.concentration = {
    hhi,
    level: concentrationLevel(hhi),
    effectiveHoldings: toDecimal(10_000).dividedBy(hhi),
  };

  // Industry exposure.
  const byIndustry = new Map<string, { value: Decimal; symbols: string[] }>();

  for (const h of priced) {
    const industry = info.get(h.symbol)?.industry?.trim() || null;

    if (!industry) result.missingIndustrySymbols.push(h.symbol);

    const key = industry ?? UNCLASSIFIED_INDUSTRY;
    const entry = byIndustry.get(key) ?? { value: toDecimal(0), symbols: [] };

    entry.value = entry.value.plus(h.value);
    entry.symbols.push(h.symbol);
    byIndustry.set(key, entry);
  }

  result.industries = [...byIndustry]
    .map(([industry, { value, symbols }]) => ({
      industry,
      value,
      percent: weight(value).times(HUNDRED),
      symbols: symbols.sort(),
    }))
    .sort(
      (a, b) =>
        b.value.comparedTo(a.value) || a.industry.localeCompare(b.industry),
    );

  // Value-weighted beta over holdings that have one.
  let coveredValue = toDecimal(0);
  let betaTimesValue = toDecimal(0);

  for (const h of priced) {
    const beta = info.get(h.symbol)?.beta;

    if (beta === null || beta === undefined || !Number.isFinite(beta)) {
      result.missingBetaSymbols.push(h.symbol);
      continue;
    }

    coveredValue = coveredValue.plus(h.value);
    betaTimesValue = betaTimesValue.plus(
      h.value.times(toDecimal(String(beta))),
    );
  }

  if (coveredValue.greaterThan(0)) {
    const portfolioBeta = betaTimesValue.dividedBy(coveredValue);
    const coveragePercent = coveredValue.dividedBy(pricedValue).times(HUNDRED);
    const marketChange = toDecimal(RISK_MARKET_DROP_PERCENT);

    result.beta = { value: portfolioBeta, coveredValue, coveragePercent };
    result.marketDrop = {
      marketChangePercent: marketChange,
      estimatedChangePercent: portfolioBeta.times(marketChange),
      estimatedChangeValue: betaTimesValue
        .times(marketChange)
        .dividedBy(HUNDRED),
      coveredValue,
      coveragePercent,
    };
  }

  return result;
}
