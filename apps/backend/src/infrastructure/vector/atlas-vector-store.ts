import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection, mongo } from 'mongoose';

import { EMBEDDING_DIMENSIONS } from '../ai/gemini.client';

import { VectorStoreUnavailableError } from './vector-store.errors';
import type {
  DocumentChunkInput,
  DocumentChunkMatch,
  DocumentSearchOptions,
  VectorStoreProvider,
} from './vector-store.types';

/** MongoDB collection holding one document per chunk, with its embedding. */
export const ATLAS_CHUNKS_COLLECTION = 'document_chunks';
export const ATLAS_VECTOR_INDEX = 'document_chunks_vector';
const EMBEDDING_PATH = 'embedding';

/** $vectorSearch allows at most 10,000 candidates. */
const MAX_CANDIDATES = 10_000;
const CANDIDATES_PER_RESULT = 20;

export const ATLAS_VECTOR_INDEX_DEFINITION = {
  fields: [
    {
      type: 'vector',
      path: EMBEDDING_PATH,
      numDimensions: EMBEDDING_DIMENSIONS,
      similarity: 'cosine',
    },
    { type: 'filter', path: 'userId' },
    { type: 'filter', path: 'documentId' },
  ],
};

interface ChunkRecord {
  userId: string;
  documentId: string;
  fileName: string;
  page: number;
  chunkIndex: number;
  text: string;
  embedding: number[];
  createdAt: Date;
}

interface SearchIndexInfo {
  name?: string;
  status?: string;
  queryable?: boolean;
  latestDefinition?: { fields?: Record<string, unknown>[] };
}

/**
 * MongoDB Atlas Vector Search for document chunks (VECTOR_PROVIDER=atlas).
 * Chunks and embeddings live in their own collection; the vector index is
 * created on first use if missing. Every $vectorSearch carries the owner's
 * userId in its `filter`, and every delete filters by userId too.
 */
@Injectable()
export class AtlasVectorStore implements VectorStoreProvider {
  readonly name = 'atlas' as const;
  private readonly logger = new Logger(AtlasVectorStore.name);
  private ready: Promise<void> | null = null;
  private lastProblem: string | null = null;

  constructor(@InjectConnection() private readonly connection: Connection) {}

  /** MongoDB is required by the app, so Atlas needs no extra settings. */
  isConfigured(): boolean {
    return true;
  }

  async init(): Promise<void> {
    try {
      await this.ensureIndex();
    } catch {
      // Already logged; document routes answer 503 until it works.
    }
  }

  async assertAvailable(): Promise<void> {
    await this.ensureIndex();
  }

  async upsertChunks(chunks: DocumentChunkInput[]): Promise<void> {
    if (chunks.length === 0) return;

    await this.run('insert', async (collection) => {
      const now = new Date();

      await collection.insertMany(
        chunks.map((chunk) => ({
          ...chunk.payload,
          embedding: chunk.vector,
          createdAt: now,
        })),
      );
    });
  }

  async search(
    userId: string,
    vector: number[],
    options: DocumentSearchOptions,
  ): Promise<DocumentChunkMatch[]> {
    return this.run('search', async (collection) => {
      const rows = await collection
        .aggregate<DocumentChunkMatch>([
          {
            $vectorSearch: {
              index: ATLAS_VECTOR_INDEX,
              path: EMBEDDING_PATH,
              queryVector: vector,
              numCandidates: Math.min(
                MAX_CANDIDATES,
                Math.max(100, options.limit * CANDIDATES_PER_RESULT),
              ),
              limit: options.limit,
              filter: this.ownerFilter(userId, options.documentId),
            },
          },
          {
            $project: {
              _id: 0,
              userId: 1,
              documentId: 1,
              fileName: 1,
              page: 1,
              chunkIndex: 1,
              text: 1,
              score: { $meta: 'vectorSearchScore' },
            },
          },
        ])
        .toArray();

      // Defence in depth: never return another user's chunk.
      return rows
        .filter((row) => row.userId === userId)
        .map((row) => ({
          userId,
          documentId: String(row.documentId),
          fileName: String(row.fileName),
          page: Number(row.page),
          chunkIndex: Number(row.chunkIndex),
          text: String(row.text ?? ''),
          score: Number(row.score),
        }));
    });
  }

  /** Exact (ENN) search limited to the document: what the index has so far. */
  async countSearchable(
    userId: string,
    documentId: string,
    probe: number[],
    limit: number,
  ): Promise<number> {
    return this.run('count', async (collection) => {
      const [row] = await collection
        .aggregate<{ found: number }>([
          {
            $vectorSearch: {
              index: ATLAS_VECTOR_INDEX,
              path: EMBEDDING_PATH,
              queryVector: probe,
              exact: true,
              limit,
              filter: this.ownerFilter(userId, documentId),
            },
          },
          { $count: 'found' },
        ])
        .toArray();

      return row?.found ?? 0;
    });
  }

  async deleteDocument(userId: string, documentId: string): Promise<void> {
    await this.run('delete', async (collection) => {
      await collection.deleteMany({
        userId: { $eq: userId },
        documentId: { $eq: documentId },
      });
    });
  }

  /** Only fields indexed as `filter` and $eq: what $vectorSearch accepts. */
  private ownerFilter(userId: string, documentId?: string) {
    const conditions: Record<string, { $eq: string }>[] = [
      { userId: { $eq: userId } },
    ];

    if (documentId) conditions.push({ documentId: { $eq: documentId } });

    return { $and: conditions };
  }

  private async run<T>(
    action: string,
    job: (collection: mongo.Collection<ChunkRecord>) => Promise<T>,
  ): Promise<T> {
    await this.ensureIndex();

    try {
      return await job(this.collection());
    } catch (error) {
      this.logger.warn(`Atlas vector ${action} failed: ${describe(error)}`);
      throw new VectorStoreUnavailableError();
    }
  }

  /** Resolves once the index is queryable; retried on every use until then. */
  private ensureIndex(): Promise<void> {
    this.ready ??= this.prepareIndex().catch((error: unknown) => {
      this.ready = null;
      throw error instanceof VectorStoreUnavailableError
        ? error
        : new VectorStoreUnavailableError();
    });

    return this.ready;
  }

  private async prepareIndex(): Promise<void> {
    let index: SearchIndexInfo | undefined;

    try {
      const db = this.connection.db;

      if (!db) throw new Error('MongoDB is not connected');

      const exists = await db
        .listCollections({ name: ATLAS_CHUNKS_COLLECTION }, { nameOnly: true })
        .toArray();

      if (exists.length === 0) {
        await db.createCollection(ATLAS_CHUNKS_COLLECTION).catch((e) => {
          // Created meanwhile by another instance.
          if ((e as { code?: number }).code !== 48) throw e;
        });
      }

      const collection = this.collection();

      await collection.createIndex({ userId: 1, documentId: 1 });

      [index] = (await collection
        .listSearchIndexes(ATLAS_VECTOR_INDEX)
        .toArray()) as SearchIndexInfo[];

      if (!index) {
        await collection.createSearchIndex({
          name: ATLAS_VECTOR_INDEX,
          type: 'vectorSearch',
          definition: ATLAS_VECTOR_INDEX_DEFINITION,
        });
        this.logger.log(
          `Created Atlas Vector Search index ${ATLAS_VECTOR_INDEX}; documents are available once it is built`,
        );
        throw new VectorStoreUnavailableError('Vector index is being built');
      }

      if (!sameDefinition(index.latestDefinition)) {
        await collection.updateSearchIndex(
          ATLAS_VECTOR_INDEX,
          ATLAS_VECTOR_INDEX_DEFINITION,
        );
        this.logger.warn(
          `Updated Atlas Vector Search index ${ATLAS_VECTOR_INDEX} to the expected definition`,
        );
      }
    } catch (error) {
      if (error instanceof VectorStoreUnavailableError) throw error;
      this.report(
        'error',
        `Atlas Vector Search index ${ATLAS_VECTOR_INDEX} could not be checked or created: ${describe(error)}. ` +
          'Document features answer 503 until this works. It needs a MongoDB Atlas cluster ' +
          '(free M0 allows 3 search indexes) or VECTOR_PROVIDER=qdrant.',
      );
      throw new VectorStoreUnavailableError();
    }

    if (index.status === 'FAILED') {
      this.report(
        'error',
        `Atlas Vector Search index ${ATLAS_VECTOR_INDEX} FAILED to build. Delete it in Atlas; it is recreated on the next use.`,
      );
      throw new VectorStoreUnavailableError();
    }

    if (!index.queryable) {
      this.report(
        'warn',
        `Atlas Vector Search index ${ATLAS_VECTOR_INDEX} is ${index.status ?? 'not ready'}; documents return 503 until it is queryable`,
      );
      throw new VectorStoreUnavailableError('Vector index is not ready');
    }

    this.lastProblem = null;
  }

  private collection(): mongo.Collection<ChunkRecord> {
    const db = this.connection.db;

    if (!db) throw new VectorStoreUnavailableError('MongoDB is not connected');

    return db.collection<ChunkRecord>(ATLAS_CHUNKS_COLLECTION);
  }

  /** Logs each distinct problem once instead of on every request. */
  private report(level: 'warn' | 'error', message: string): void {
    if (message === this.lastProblem) return;
    this.lastProblem = message;
    this.logger[level](message);
  }
}

function sameDefinition(definition: SearchIndexInfo['latestDefinition']) {
  const key = (fields: Record<string, unknown>[] = []) =>
    fields
      .map((f) =>
        [f.type, f.path, f.numDimensions ?? '', f.similarity ?? ''].join(':'),
      )
      .sort()
      .join('|');

  return (
    key(definition?.fields) === key(ATLAS_VECTOR_INDEX_DEFINITION.fields)
  );
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
