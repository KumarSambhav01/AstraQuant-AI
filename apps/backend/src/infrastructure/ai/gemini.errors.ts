export type GeminiErrorKind =
  | 'not_configured'
  | 'rate_limited'
  | 'unavailable'
  | 'timeout'
  | 'failed';

/** Provider-neutral failure from GeminiClient. Never carries the API key. */
export class GeminiError extends Error {
  constructor(
    readonly kind: GeminiErrorKind,
    message: string,
    readonly status?: number,
    /** 503 or a single call timing out: worth one retry, then the fallback model. */
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'GeminiError';
  }
}
