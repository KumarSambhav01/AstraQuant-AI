import { Decimal } from 'decimal.js';

/**
 * Decimal constructor used for all portfolio arithmetic.
 * 40 significant digits keeps rounding error from divisions (e.g. average
 * cost of 31 / 3) far below anything that survives output rounding.
 */
export const PortfolioDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_EVEN,
});

export type DecimalInput = Decimal | string | number;

export const toDecimal = (value: DecimalInput): Decimal =>
  new PortfolioDecimal(value);

/**
 * Rounds only at the API boundary (half-up, the usual money convention)
 * and returns a fixed-point string such as "1523.40". Never returns "-0.00".
 */
export function formatDecimal(value: Decimal, decimals: number): string {
  const rounded = value.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);

  return (rounded.isZero() ? rounded.abs() : rounded).toFixed(decimals);
}
