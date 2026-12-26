/** Mirrors backend ExchangeRatesResponse (GET /currency/rates). */
export interface ExchangeRates {
  base: string;
  /** Units of each currency per 1 USD (decimal strings), USD included. */
  rates: Record<string, string>;
  /** When the provider last updated (ISO). */
  updatedAt: string;
  nextUpdateAt: string;
  /** Provider down: these are the last saved rates. */
  stale: boolean;
  /** Required attribution: "Rates By Exchange Rate API". */
  attribution: { name: string; url: string };
}
