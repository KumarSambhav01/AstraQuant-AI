import type { Decimal } from 'decimal.js';

import { toDecimal } from '../portfolio/portfolio-decimal';

import { AlertDirection } from './alerts.constants';

/** Pure alert maths (decimal.js, no floats): no database, no HTTP. */

/** "200.00" → "200", so equal targets are stored identically. */
export function normalizeTargetPrice(value: string): string {
  return toDecimal(value).toFixed();
}

/**
 * A quote's price as a Decimal, or null when it is unusable. Finnhub sends
 * JS numbers; String() gives their shortest exact decimal form.
 */
export function quotePrice(price: unknown): Decimal | null {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return null;
  }

  return toDecimal(String(price));
}

/** "above" fires at or above the target, "below" at or below. */
export function isAlertTriggered(
  direction: AlertDirection,
  target: Decimal,
  price: Decimal,
): boolean {
  return direction === AlertDirection.ABOVE
    ? price.greaterThanOrEqualTo(target)
    : price.lessThanOrEqualTo(target);
}

/** USD with at least 2 decimals, keeping any extra digits: $1,234.5 → $1,234.50. */
export function formatUsd(value: Decimal): string {
  const fixed = value.toFixed(Math.max(2, value.decimalPlaces()));
  const [whole, fraction] = fixed.split('.');

  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export function alertMessage(
  symbol: string,
  direction: AlertDirection,
  target: Decimal,
  price: Decimal,
): string {
  const side = direction === AlertDirection.ABOVE ? 'at or above' : 'at or below';

  return `${symbol} is at ${formatUsd(price)}, ${side} your target of ${formatUsd(target)}.`;
}
