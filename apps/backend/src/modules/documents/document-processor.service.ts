import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { GeminiClient, GeminiError } from '../../infrastructure/ai';
import {
  VectorStoreService,
  VectorStoreUnavailableError,
} from '../../infrastructure/vector';

import { chunkPages, type TextChunk } from './chunker';
import {
  DOCUMENT_FAILURE,
  DOCUMENT_LIMITS,
  DocumentStatus,
  embeddingDocumentText,
} from './documents.constants';
import { DocumentProcessingError, extractPdfText } from './pdf-text';
import {
  StoredDocument,
  StoredDocumentDocument,
} from './schemas/document.schema';

export interface DocumentJob {
  documentId: string;
  userId: string;
  fileName: string;
  buffer: Buffer;
}

/**
 * Background indexing: extract text per page, chunk with overlap, embed with
 * Gemini, store in the vector store (Atlas or Qdrant) and wait until search
 * finds the chunks. Runs in memory with a small concurrency limit; a
 * restart marks unfinished documents as failed (see DocumentsService).
 */
@Injectable()
export class DocumentProcessorService {
  private readonly logger = new Logger(DocumentProcessorService.name);
  private readonly queue: DocumentJob[] = [];
  private active = 0;

  constructor(
    @InjectModel(StoredDocument.name)
    private readonly documentModel: Model<StoredDocumentDocument>,
    private readonly gemini: GeminiClient,
    private readonly vectorStore: VectorStoreService,
  ) {}

  /** Queues a job and returns at once. */
  enqueue(job: DocumentJob): void {
    this.queue.push(job);
    this.drain();
  }

  /** Waits for `ms`; a method so tests can skip the backoff. */
  sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private drain(): void {
    while (
      this.active < DOCUMENT_LIMITS.PROCESSING_CONCURRENCY &&
      this.queue.length > 0
    ) {
      const job = this.queue.shift() as DocumentJob;

      this.active++;
      void this.process(job).finally(() => {
        this.active--;
        this.drain();
      });
    }
  }

  /** Never throws: every outcome ends as ready or failed. */
  async process(job: DocumentJob): Promise<void> {
    const filter = {
      _id: new Types.ObjectId(job.documentId),
      userId: new Types.ObjectId(job.userId),
      status: DocumentStatus.PROCESSING,
    };
    let pageCount: number | null = null;

    try {
      const pdf = await extractPdfText(job.buffer);

      pageCount = pdf.pageCount;

      const chunks = chunkPages(pdf.pages, {
        size: DOCUMENT_LIMITS.CHUNK_SIZE,
        overlap: DOCUMENT_LIMITS.CHUNK_OVERLAP,
        minLength: DOCUMENT_LIMITS.MIN_CHUNK_LENGTH,
        maxChunks: DOCUMENT_LIMITS.MAX_CHUNKS,
      });

      if (chunks.length === 0) {
        throw new DocumentProcessingError(DOCUMENT_FAILURE.NO_TEXT);
      }

      if (chunks.length > DOCUMENT_LIMITS.MAX_CHUNKS) {
        throw new DocumentProcessingError(DOCUMENT_FAILURE.TOO_MANY_CHUNKS);
      }

      const probe = await this.indexChunks(job, chunks);

      await this.waitUntilSearchable(job, chunks.length, probe);

      const updated = await this.documentModel
        .findOneAndUpdate(filter, {
          $set: {
            status: DocumentStatus.READY,
            pageCount,
            chunkCount: chunks.length,
            failureReason: null,
            processedAt: new Date(),
          },
        })
        .exec();

      if (!updated) {
        // Deleted while indexing: drop the vectors written meanwhile.
        await this.removeVectors(job);
      }
    } catch (error) {
      const reason = this.reasonFor(error);

      this.logger.warn(
        `Document ${job.documentId} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.removeVectors(job);
      await this.documentModel
        .updateOne(filter, {
          $set: {
            status: DocumentStatus.FAILED,
            failureReason: reason,
            pageCount,
            processedAt: new Date(),
          },
        })
        .exec()
        .catch((e: unknown) =>
          this.logger.error(
            `Could not mark document ${job.documentId} as failed: ${String(e)}`,
          ),
        );
    }
  }

  /**
   * Polls until a search scoped to this document finds every chunk (Atlas
   * indexes inserts with a short delay), then the document may be "ready".
   */
  private async waitUntilSearchable(
    job: DocumentJob,
    expected: number,
    probe: number[],
  ): Promise<void> {
    for (let check = 1; ; check++) {
      const found = await this.vectorStore.countSearchable(
        job.userId,
        job.documentId,
        probe,
        expected,
      );

      if (found >= expected) return;

      if (check >= DOCUMENT_LIMITS.SEARCHABLE_MAX_CHECKS) {
        throw new DocumentProcessingError(DOCUMENT_FAILURE.INDEX_TIMEOUT);
      }

      await this.sleep(DOCUMENT_LIMITS.SEARCHABLE_POLL_MS);
    }
  }

  /** Embeds and stores every chunk; returns the first vector as a probe. */
  private async indexChunks(
    job: DocumentJob,
    chunks: TextChunk[],
  ): Promise<number[]> {
    let probe: number[] = [];

    for (let i = 0; i < chunks.length; i += DOCUMENT_LIMITS.EMBED_BATCH_SIZE) {
      const batch = chunks.slice(i, i + DOCUMENT_LIMITS.EMBED_BATCH_SIZE);
      const vectors = await this.embedWithBackoff(
        batch.map((chunk) => embeddingDocumentText(job.fileName, chunk.text)),
      );

      if (i === 0) probe = vectors[0];

      await this.vectorStore.upsertChunks(
        batch.map((chunk, j) => ({
          vector: vectors[j],
          payload: {
            userId: job.userId,
            documentId: job.documentId,
            fileName: job.fileName,
            page: chunk.page,
            chunkIndex: i + j,
            text: chunk.text,
          },
        })),
      );
    }

    return probe;
  }

  /** 429: exponential backoff. 503/timeout: one retry. Others: fail. */
  private async embedWithBackoff(texts: string[]): Promise<number[][]> {
    let rateLimitRetries = 0;
    let retriedUnavailable = false;

    for (;;) {
      try {
        return await this.gemini.embed(texts);
      } catch (error) {
        if (!(error instanceof GeminiError)) throw error;

        const backoff = DOCUMENT_LIMITS.RATE_LIMIT_BACKOFF_MS;

        if (
          error.kind === 'rate_limited' &&
          rateLimitRetries < backoff.length
        ) {
          await this.sleep(backoff[rateLimitRetries++]);
          continue;
        }

        if (error.retryable && !retriedUnavailable) {
          retriedUnavailable = true;
          await this.sleep(DOCUMENT_LIMITS.RETRY_DELAY_MS);
          continue;
        }

        throw error;
      }
    }
  }

  private async removeVectors(job: DocumentJob): Promise<void> {
    try {
      await this.vectorStore.deleteDocument(job.userId, job.documentId);
    } catch {
      this.logger.warn(`Could not remove vectors of ${job.documentId}`);
    }
  }

  private reasonFor(error: unknown): string {
    if (error instanceof DocumentProcessingError) return error.reason;
    if (error instanceof VectorStoreUnavailableError) {
      return DOCUMENT_FAILURE.STORE_UNAVAILABLE;
    }
    if (error instanceof GeminiError) {
      return error.kind === 'rate_limited'
        ? DOCUMENT_FAILURE.RATE_LIMITED
        : DOCUMENT_FAILURE.AI_UNAVAILABLE;
    }

    return DOCUMENT_FAILURE.UNKNOWN;
  }
}
