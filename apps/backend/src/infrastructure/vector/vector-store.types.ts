/** Where document chunks and their embeddings are stored. */
export const VECTOR_PROVIDERS = ['atlas', 'qdrant'] as const;

export type VectorProvider = (typeof VECTOR_PROVIDERS)[number];

/** Stored with every vector. userId is the owner from the JWT. */
export interface DocumentChunkPayload {
  userId: string;
  documentId: string;
  fileName: string;
  page: number;
  chunkIndex: number;
  text: string;
}

export interface DocumentChunkInput {
  vector: number[];
  payload: DocumentChunkPayload;
}

export interface DocumentChunkMatch extends DocumentChunkPayload {
  score: number;
}

export interface DocumentSearchOptions {
  /** Only chunks of this document (still scoped to userId). */
  documentId?: string;
  limit: number;
}

/**
 * One vector store backend. Every search, count and delete takes the owner's
 * userId and filters by it inside the store's own query. Failures surface
 * as VectorStoreUnavailableError so only document features degrade.
 */
export interface VectorStoreProvider {
  readonly name: VectorProvider;

  isConfigured(): boolean;

  /** Best-effort setup at startup; never throws. */
  init(): Promise<void>;

  /** Throws VectorStoreUnavailableError if the store can't be used now. */
  assertAvailable(): Promise<void>;

  upsertChunks(chunks: DocumentChunkInput[]): Promise<void>;

  search(
    userId: string,
    vector: number[],
    options: DocumentSearchOptions,
  ): Promise<DocumentChunkMatch[]>;

  /**
   * How many chunks of one user document a search can find right now
   * (at most `limit`). Used to wait for an eventually consistent index.
   */
  countSearchable(
    userId: string,
    documentId: string,
    probe: number[],
    limit: number,
  ): Promise<number>;

  /** Removes every chunk of one document owned by userId. */
  deleteDocument(userId: string, documentId: string): Promise<void>;
}
