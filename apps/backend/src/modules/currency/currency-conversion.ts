import type { Decimal } from 'decimal.js';

import { toDecimal } from '../portfolio/portfolio-decimal';

import { BASE_CURRENCY } from './currency.constants';

/** Units of each currency per 1 USD, as decimal strings ("INR" → "83.12"). */
export type UsdRates = Readonly<Record<string, string>>;

/** Units of `currency` per 1 USD; USD is always 1. null when unknown. */
export function usdRate(
  currency: string,
  rates: UsdRates | null | undefined,
): Decimal | null {
  if (currency === BASE_CURRENCY) return toDecimal(1);

  const raw = rates?.[currency];

  if (raw === undefined) return null;

  const rate = toDecimal(raw);

  return rate.isFinite() && rate.greaterThan(0) ? rate : null;
}

/** `amount` in `currency` converted to USD at the given rates (decimal.js). */
export function toUsd(
  amount: Decimal,
  currency: string,
  rates: UsdRates | null | undefined,
): Decimal | null {
  const rate = usdRate(currency, rates);

  return rate ? amount.dividedBy(rate) : null;
}
