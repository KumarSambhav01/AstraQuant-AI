import type { VectorProvider } from '../../infrastructure/vector/vector-store.types';

export const DOCUMENT_LIMITS = {
  MAX_FILE_BYTES: 10 * 1024 * 1024,
  MAX_PAGES: 100,
  MAX_CHUNKS: 300,
  MAX_DOCUMENTS_PER_USER: 50,
  FILE_NAME_MAX_LENGTH: 200,
  /** Characters per chunk and overlap between neighbours (same page only). */
  CHUNK_SIZE: 1200,
  CHUNK_OVERLAP: 200,
  /** Shorter chunks are noise (page numbers, headers). */
  MIN_CHUNK_LENGTH: 20,
  /** Chunks per embedContent call (kept well under the 8,192-token input limit). */
  EMBED_BATCH_SIZE: 8,
  /** Waits before retrying a Gemini 429 while indexing (exponential backoff). */
  RATE_LIMIT_BACKOFF_MS: [2_000, 4_000, 8_000, 16_000, 32_000],
  /** Wait before the one retry of a busy (503) or timed-out embedding call. */
  RETRY_DELAY_MS: 2_000,
  /** Documents indexed at the same time; others wait in memory. */
  PROCESSING_CONCURRENCY: 2,
  /** Passages a Copilot search returns. */
  SEARCH_RESULTS: 6,
  SEARCH_QUERY_MAX_LENGTH: 1000,
  /**
   * Atlas indexes new chunks with a short delay: a document is marked ready
   * only once search finds all its chunks, checked every 2 s for up to 90 s.
   */
  SEARCHABLE_POLL_MS: 2_000,
  SEARCHABLE_MAX_CHECKS: 45,
} as const;

export enum DocumentStatus {
  PROCESSING = 'processing',
  READY = 'ready',
  FAILED = 'failed',
}

/** User-facing failure reasons stored on the document. */
export const DOCUMENT_FAILURE = {
  NO_TEXT:
    'No selectable text was found. This looks like a scanned or image-only PDF, and text recognition (OCR) is not supported yet.',
  TOO_MANY_PAGES: `This PDF has more than ${DOCUMENT_LIMITS.MAX_PAGES} pages. Split it into smaller files.`,
  TOO_MANY_CHUNKS: `This PDF has too much text to index (more than ${DOCUMENT_LIMITS.MAX_CHUNKS} passages). Split it into smaller files.`,
  UNREADABLE:
    'The PDF could not be read. It may be damaged or password-protected.',
  RATE_LIMITED:
    "The AI provider's rate limit was reached while indexing. Delete the document and upload it again in a few minutes.",
  AI_UNAVAILABLE:
    'The AI service was unavailable while indexing. Delete the document and upload it again.',
  STORE_UNAVAILABLE:
    'The document store was unavailable while indexing. Delete the document and upload it again.',
  INDEX_TIMEOUT:
    'The search index took too long to include this document. Delete it and upload it again.',
  OTHER_PROVIDER:
    'This document was processed with a different search store. Please upload again.',
  INTERRUPTED:
    'Processing was interrupted by a server restart. Delete the document and upload it again.',
  UNKNOWN:
    'Processing failed unexpectedly. Delete the document and upload it again.',
} as const;

/**
 * The store that holds a document's chunks. Documents from before
 * VECTOR_PROVIDER existed were always indexed in Qdrant.
 */
export const chunksProviderOf = (doc: {
  vectorProvider?: VectorProvider | null;
}): VectorProvider => doc.vectorProvider ?? 'qdrant';

/** A ready document whose chunks live in a store that is no longer used. */
export const isFromOtherProvider = (
  doc: { status: DocumentStatus; vectorProvider?: VectorProvider | null },
  active: VectorProvider,
): boolean =>
  doc.status === DocumentStatus.READY && chunksProviderOf(doc) !== active;

/** Gemini embedding 2 formats (no task_type field for this model). */
export const embeddingDocumentText = (fileName: string, text: string) =>
  `title: ${fileName} | text: ${text}`;

export const embeddingQueryText = (query: string) =>
  `task: question answering | query: ${query}`;
