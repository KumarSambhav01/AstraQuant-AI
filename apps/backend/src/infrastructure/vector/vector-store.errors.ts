/** The vector store (Atlas or Qdrant) is not configured, not ready or failed. Maps to 503. */
export class VectorStoreUnavailableError extends Error {
  constructor(message = 'Vector store unavailable') {
    super(message);
    this.name = 'VectorStoreUnavailableError';
  }
}
