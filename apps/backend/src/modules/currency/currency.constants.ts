export const BASE_CURRENCY = 'USD';

export const EXCHANGE_RATES = {
  /** Free, keyless endpoint; requires the "Rates By Exchange Rate API" attribution. */
  URL: 'https://open.er-api.com/v6/latest/USD',
  ATTRIBUTION_NAME: 'Exchange Rate API',
  ATTRIBUTION_URL: 'https://www.exchangerate-api.com',
  CACHE_KEY: 'fx:rates:USD',
  REQUEST_TIMEOUT_MS: 8_000,
  /** If the provider is late with its update, ask again at most this often. */
  MIN_REFRESH_MS: 15 * 60 * 1000,
  /** After a failed fetch, serve the saved rates this long before retrying. */
  RETRY_AFTER_FAILURE_MS: 60 * 1000,
} as const;

export const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

export const CURRENCY_NOTE =
  'Holdings in other currencies are converted to USD at the current exchange rate, cost and value alike, so currency gains or losses are not included.';
