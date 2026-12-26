export enum TransactionType {
  BUY = 'BUY',
  SELL = 'SELL',
}

/**
 * Currency of portfolio totals. Each transaction and holding keeps its
 * stock's own currency (USD for US listings, INR for NSE/BSE); totals,
 * allocation and risk convert every holding to USD first.
 */
export const PORTFOLIO_CURRENCY = 'USD';

/**
 * Precision rules.
 * - Inputs are accepted as decimal strings and stored as Mongo Decimal128.
 * - All arithmetic is done with decimal.js (never JS floating point).
 * - Output money/percent values are rounded only at the API boundary.
 */
export const PORTFOLIO_PRECISION = {
  QUANTITY_DECIMALS: 8, // fractional shares
  PRICE_DECIMALS: 6,
  FEES_DECIMALS: 4,
  MONEY_OUTPUT_DECIMALS: 2,
  PERCENT_OUTPUT_DECIMALS: 2,
} as const;

export const TRANSACTIONS_PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

/** Letters, digits, ".", "-" and "&" (e.g. M&M.NS). */
export const SYMBOL_PATTERN = /^[A-Z0-9.&-]+$/;
