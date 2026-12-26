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

/** Whole part grouped 1,234,567 or, for INR, the Indian 12,34,567. */
function groupDigits(whole: string, indian: boolean): string {
  if (!indian || whole.length <= 3) {
    return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');

  return `${head},${whole.slice(-3)}`;
}

/**
 * An amount with at least 2 decimals, keeping any extra digits, in its own
 * currency: $1,234.50, ₹1,23,456.50, or "1,234.50 EUR" for other codes.
 */
export function formatAmount(value: Decimal, currency = 'USD'): string {
  const fixed = value.toFixed(Math.max(2, value.decimalPlaces()));
  const [whole, fraction] = fixed.split('.');
  const digits = `${groupDigits(whole, currency === 'INR')}.${fraction}`;

  if (currency === 'USD') return `$${digits}`;
  if (currency === 'INR') return `₹${digits}`;

  return `${digits} ${currency}`;
}

/** USD with at least 2 decimals, keeping any extra digits: $1,234.5 → $1,234.50. */
export function formatUsd(value: Decimal): string {
  return formatAmount(value, 'USD');
}

export function alertMessage(
  symbol: string,
  direction: AlertDirection,
  target: Decimal,
  price: Decimal,
  currency = 'USD',
): string {
  const side = direction === AlertDirection.ABOVE ? 'at or above' : 'at or below';

  return `${symbol} is at ${formatAmount(price, currency)}, ${side} your target of ${formatAmount(target, currency)}.`;
}
