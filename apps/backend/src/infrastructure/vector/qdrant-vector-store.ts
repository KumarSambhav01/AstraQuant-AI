import { randomUUID } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import { env } from '@astraquant/shared-config';

import { EMBEDDING_DIMENSIONS } from '../ai/gemini.client';

import { VectorStoreUnavailableError } from './vector-store.errors';
import type {
  DocumentChunkInput,
  DocumentChunkMatch,
  DocumentChunkPayload,
  DocumentSearchOptions,
  VectorStoreProvider,
} from './vector-store.types';

export const DOCUMENT_CHUNKS_COLLECTION = 'document_chunks';

/**
 * Qdrant access for document chunks (VECTOR_PROVIDER=qdrant). Every search
 * and delete filters by the owner's userId; callers cannot skip it. Any
 * Qdrant failure becomes a VectorStoreUnavailableError so only document
 * features degrade. No client is created unless it is used.
 */
@Injectable()
export class QdrantVectorStore implements VectorStoreProvider {
  readonly name = 'qdrant' as const;
  private readonly logger = new Logger(QdrantVectorStore.name);
  private readonly url = env.QDRANT_URL?.trim() || undefined;
  private client: QdrantClient | null = null;
  private ready: Promise<void> | null = null;

  isConfigured(): boolean {
    return this.url !== undefined;
  }

  /** Best effort at startup; a down Qdrant is retried on first use. */
  async init(): Promise<void> {
    if (!this.isConfigured()) {
      this.logger.warn('QDRANT_URL is not set: document features are off');
      return;
    }

    try {
      await this.ensureCollection();
    } catch {
      this.logger.warn('Qdrant unreachable at startup; will retry on use');
    }
  }

  /** Throws VectorStoreUnavailableError if Qdrant can't be reached. */
  async assertAvailable(): Promise<void> {
    await this.ensureCollection();
  }

  async upsertChunks(chunks: DocumentChunkInput[]): Promise<void> {
    if (chunks.length === 0) return;

    await this.run('upsert', async (client) => {
      await client.upsert(DOCUMENT_CHUNKS_COLLECTION, {
        wait: true,
        points: chunks.map((chunk) => ({
          id: randomUUID(),
          vector: chunk.vector,
          payload: { ...chunk.payload },
        })),
      });
    });
  }

  async search(
    userId: string,
    vector: number[],
    options: DocumentSearchOptions,
  ): Promise<DocumentChunkMatch[]> {
    return this.run('search', async (client) => {
      const result = await client.query(DOCUMENT_CHUNKS_COLLECTION, {
        query: vector,
        filter: this.ownerFilter(userId, options.documentId),
        limit: options.limit,
        with_payload: true,
      });

      return result.points.flatMap((point) => {
        const payload = point.payload as Partial<DocumentChunkPayload> | null;

        // Defence in depth: never return another user's chunk.
        if (!payload || payload.userId !== userId) return [];

        return [
          {
            userId,
            documentId: String(payload.documentId),
            fileName: String(payload.fileName),
            page: Number(payload.page),
            chunkIndex: Number(payload.chunkIndex),
            text: String(payload.text ?? ''),
            score: point.score,
          },
        ];
      });
    });
  }

  /** Upserts wait for indexing, so this is exact at once. */
  async countSearchable(
    userId: string,
    documentId: string,
    _probe: number[],
    limit: number,
  ): Promise<number> {
    return this.run('count', async (client) => {
      const { count } = await client.count(DOCUMENT_CHUNKS_COLLECTION, {
        filter: this.ownerFilter(userId, documentId),
        exact: true,
      });

      return Math.min(count, limit);
    });
  }

  /** Removes every vector of one document owned by userId. */
  async deleteDocument(userId: string, documentId: string): Promise<void> {
    await this.run('delete', async (client) => {
      await client.delete(DOCUMENT_CHUNKS_COLLECTION, {
        wait: true,
        filter: this.ownerFilter(userId, documentId),
      });
    });
  }

  private ownerFilter(userId: string, documentId?: string) {
    const must = [{ key: 'userId', match: { value: userId } }];

    if (documentId) {
      must.push({ key: 'documentId', match: { value: documentId } });
    }

    return { must };
  }

  private async run<T>(
    action: string,
    job: (client: QdrantClient) => Promise<T>,
  ): Promise<T> {
    await this.ensureCollection();

    try {
      return await job(this.getClient());
    } catch (error) {
      this.logger.warn(`Qdrant ${action} failed: ${this.describe(error)}`);
      throw new VectorStoreUnavailableError();
    }
  }

  /** Creates the collection and payload indexes once; retried after a failure. */
  private ensureCollection(): Promise<void> {
    this.ready ??= this.createCollectionIfMissing().catch((error: unknown) => {
      this.ready = null;
      if (error instanceof VectorStoreUnavailableError) throw error;
      this.logger.warn(`Qdrant setup failed: ${this.describe(error)}`);
      throw new VectorStoreUnavailableError();
    });

    return this.ready;
  }

  private async createCollectionIfMissing(): Promise<void> {
    const client = this.getClient();
    const { exists } = await client.collectionExists(
      DOCUMENT_CHUNKS_COLLECTION,
    );

    if (!exists) {
      await client.createCollection(DOCUMENT_CHUNKS_COLLECTION, {
        vectors: { size: EMBEDDING_DIMENSIONS, distance: 'Cosine' },
      });
      this.logger.log(
        `Created Qdrant collection ${DOCUMENT_CHUNKS_COLLECTION}`,
      );
    }

    // Idempotent: creating an existing index is a no-op.
    for (const field of ['userId', 'documentId']) {
      await client.createPayloadIndex(DOCUMENT_CHUNKS_COLLECTION, {
        field_name: field,
        field_schema: 'keyword',
        wait: true,
      });
    }
  }

  private getClient(): QdrantClient {
    if (!this.url) {
      throw new VectorStoreUnavailableError('QDRANT_URL is not set');
    }

    this.client ??= new QdrantClient({
      url: this.url,
      apiKey: env.QDRANT_API_KEY?.trim() || undefined,
      checkCompatibility: false,
      // Fail fast (→ 503 on document routes) instead of the 300 s default.
      timeout: 10_000,
    });

    return this.client;
  }

  private describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
