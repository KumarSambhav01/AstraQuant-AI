/**
 * Which market a symbol belongs to. US tickers ("AAPL", "BRK.B") go to
 * Finnhub; NSE (".NS") and BSE (".BO") listings and the two Indian indices
 * go to the Indian market provider.
 */

export type StockExchange = 'US' | 'NSE' | 'BSE';

/** Ticker characters: letters, digits, ".", "-" and "&" (e.g. M&M.NS). */
export const STOCK_SYMBOL_PATTERN = /^[A-Z0-9.&-]{1,20}$/;

/** Indian index symbols served by the Indian provider (quotes only). */
export const INDIAN_INDICES = {
  '^NSEI': 'NIFTY 50',
  '^BSESN': 'SENSEX',
} as const;

export type IndianIndexSymbol = keyof typeof INDIAN_INDICES;

export const isIndianIndex = (symbol: string): symbol is IndianIndexSymbol =>
  Object.prototype.hasOwnProperty.call(INDIAN_INDICES, symbol);

/** "RELIANCE.NS", "500325.BO" or an Indian index. Expects an upper-case symbol. */
export function isIndianSymbol(symbol: string): boolean {
  return (
    isIndianIndex(symbol) ||
    ((symbol.endsWith('.NS') || symbol.endsWith('.BO')) && symbol.length > 3)
  );
}

export function exchangeForSymbol(symbol: string): StockExchange {
  if (symbol.endsWith('.NS') || symbol === '^NSEI') return 'NSE';
  if (symbol.endsWith('.BO') || symbol === '^BSESN') return 'BSE';

  return 'US';
}

/** The currency a listing trades in when the provider does not say. */
export function currencyForSymbol(symbol: string): string {
  return isIndianSymbol(symbol) ? 'INR' : 'USD';
}

/** Trimmed, upper-case; null when it is not a stock or known index symbol. */
export function normalizeSymbol(raw: string): string | null {
  const symbol = raw.trim().toUpperCase();

  if (isIndianIndex(symbol)) return symbol;

  return STOCK_SYMBOL_PATTERN.test(symbol) ? symbol : null;
}
