import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { env } from '@astraquant/shared-config';

import { AtlasVectorStore } from './atlas-vector-store';
import { QdrantVectorStore } from './qdrant-vector-store';
import type {
  DocumentChunkInput,
  DocumentChunkMatch,
  DocumentSearchOptions,
  VectorProvider,
  VectorStoreProvider,
} from './vector-store.types';

/**
 * The vector store the documents feature uses: Atlas Vector Search or Qdrant,
 * picked by VECTOR_PROVIDER (default atlas). Only the selected provider is
 * set up at startup, so a missing Qdrant never blocks the app.
 */
@Injectable()
export class VectorStoreService implements OnModuleInit {
  private readonly logger = new Logger(VectorStoreService.name);
  readonly provider: VectorProvider;
  private readonly providers: Record<VectorProvider, VectorStoreProvider>;

  constructor(atlas: AtlasVectorStore, qdrant: QdrantVectorStore) {
    this.providers = { atlas, qdrant };
    this.provider = env.VECTOR_PROVIDER ?? 'atlas';
  }

  private get active(): VectorStoreProvider {
    return this.providers[this.provider];
  }

  async onModuleInit(): Promise<void> {
    this.logger.log(`Document vector store: ${this.provider}`);
    // Not awaited: index setup must never delay or fail startup.
    void this.active.init();
  }

  isConfigured(): boolean {
    return this.active.isConfigured();
  }

  assertAvailable(): Promise<void> {
    return this.active.assertAvailable();
  }

  upsertChunks(chunks: DocumentChunkInput[]): Promise<void> {
    return this.active.upsertChunks(chunks);
  }

  search(
    userId: string,
    vector: number[],
    options: DocumentSearchOptions,
  ): Promise<DocumentChunkMatch[]> {
    return this.active.search(userId, vector, options);
  }

  countSearchable(
    userId: string,
    documentId: string,
    probe: number[],
    limit: number,
  ): Promise<number> {
    return this.active.countSearchable(userId, documentId, probe, limit);
  }

  deleteDocument(userId: string, documentId: string): Promise<void> {
    return this.active.deleteDocument(userId, documentId);
  }

  /**
   * Best-effort cleanup of a document indexed by the other provider (after a
   * VECTOR_PROVIDER switch). Skipped when that provider is not configured.
   */
  async deleteFromProvider(
    provider: VectorProvider,
    userId: string,
    documentId: string,
  ): Promise<void> {
    const store = this.providers[provider];

    if (!store.isConfigured()) return;

    try {
      await store.deleteDocument(userId, documentId);
    } catch {
      this.logger.warn(
        `Could not remove ${provider} chunks of document ${documentId}`,
      );
    }
  }
}
