/** Qdrant is not configured, unreachable or failed. Maps to 503. */
export class VectorStoreUnavailableError extends Error {
  constructor(message = 'Vector store unavailable') {
    super(message);
    this.name = 'VectorStoreUnavailableError';
  }
}
