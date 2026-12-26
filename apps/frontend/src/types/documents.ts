export type DocumentStatus = "processing" | "ready" | "failed";

/** An uploaded PDF and its indexing status. */
export interface UserDocument {
  id: string;
  fileName: string;
  sizeBytes: number;
  status: DocumentStatus;
  /** Why processing failed (status "failed" only). */
  failureReason: string | null;
  pageCount: number | null;
  chunkCount: number | null;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
}
