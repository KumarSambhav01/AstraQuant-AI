import type { Holding } from "@/types/portfolio";

/**
 * Fixed categorical order (see --series-* in globals.css; the dark theme overrides them).
 * Each var() carries its light-theme hex as a fallback: if the variable is missing (e.g. a
 * stale stylesheet), an SVG fill would otherwise default to black and the legend to nothing.
 * A 8th+ holding folds into "Other".
 */
const SERIES_COLORS = [
  "var(--series-1, #257de0)",
  "var(--series-2, #f47230)",
  "var(--series-3, #00b894)",
  "var(--series-4, #f2a600)",
  "var(--series-5, #ee7fac)",
  "var(--series-6, #008a17)",
  "var(--series-7, #6a4ce2)",
] as const;

export const OTHER_COLOR = "var(--series-other, #a3a3a3)";

export interface AllocationSlice {
  key: string;
  label: string;
  /** Backend allocationPercent (2 decimals), as a number for chart geometry only. */
  value: number;
  /** Display string, straight from the API where possible. */
  percent: string;
  color: string;
}

/** Percent strings have at most 2 decimals, so summing hundredths as integers is exact. */
const toHundredths = (value: string): number => Math.round(Number(value) * 100);

/**
 * Donut slices from the backend's allocationPercent (USD-based, so INR and USD holdings
 * compare fairly). The largest seven priced holdings
 * get their own colour; the rest share "Other". Unpriced holdings have no allocation.
 */
export function buildAllocation(holdings: Holding[]): {
  slices: AllocationSlice[];
  colorBySymbol: Map<string, string>;
} {
  const priced = holdings
    .filter((holding): holding is Holding & { allocationPercent: string } =>
      holding.allocationPercent !== null && Number(holding.allocationPercent) > 0,
    )
    .sort((a, b) => Number(b.allocationPercent) - Number(a.allocationPercent));

  const own = priced.slice(0, SERIES_COLORS.length);
  const rest = priced.slice(SERIES_COLORS.length);

  // Colour follows the symbol (alphabetical), not its rank, so a price move never repaints.
  const colorBySymbol = new Map<string, string>();
  [...own]
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
    .forEach((holding, index) => colorBySymbol.set(holding.symbol, SERIES_COLORS[index]));

  const slices: AllocationSlice[] = own.map((holding) => ({
    key: holding.symbol,
    label: holding.symbol,
    value: Number(holding.allocationPercent),
    percent: holding.allocationPercent,
    color: colorBySymbol.get(holding.symbol) ?? OTHER_COLOR,
  }));

  if (rest.length > 0) {
    const hundredths = rest.reduce((sum, holding) => sum + toHundredths(holding.allocationPercent), 0);

    rest.forEach((holding) => colorBySymbol.set(holding.symbol, OTHER_COLOR));
    slices.push({
      key: "__other",
      label: `Other (${rest.length})`,
      value: hundredths / 100,
      percent: (hundredths / 100).toFixed(2),
      color: OTHER_COLOR,
    });
  }

  return { slices, colorBySymbol };
}
