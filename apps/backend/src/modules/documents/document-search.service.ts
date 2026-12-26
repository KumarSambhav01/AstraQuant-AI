import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { GeminiClient } from '../../infrastructure/ai';
import {
  VectorStoreService,
  type DocumentChunkMatch,
} from '../../infrastructure/vector';

import {
  DOCUMENT_FAILURE,
  DOCUMENT_LIMITS,
  DocumentStatus,
  embeddingQueryText,
  isFromOtherProvider,
} from './documents.constants';
import { parseDocumentId, type LeanDocument } from './documents.service';
import {
  StoredDocument,
  StoredDocumentDocument,
} from './schemas/document.schema';

export interface DocumentPassage {
  documentId: string;
  fileName: string;
  page: number;
  text: string;
  score: number;
}

export interface DocumentSearchResult {
  /** Ready documents searched (one when scoped). */
  searchedDocuments: number;
  passages: DocumentPassage[];
}

/** Semantic search over the user's ready documents (used by the Copilot). */
@Injectable()
export class DocumentSearchService {
  constructor(
    @InjectModel(StoredDocument.name)
    private readonly documentModel: Model<StoredDocumentDocument>,
    private readonly gemini: GeminiClient,
    private readonly vectorStore: VectorStoreService,
  ) {}

  /** A document the user owns and that is ready to be searched. */
  async getReadyDocument(
    userId: string,
    documentId: string,
  ): Promise<{ id: string; fileName: string }> {
    const doc = await this.documentModel
      .findOne({
        _id: parseDocumentId(documentId),
        userId: new Types.ObjectId(userId),
      })
      .select({ fileName: 1, status: 1, vectorProvider: 1 })
      .lean<LeanDocument>()
      .exec();

    if (!doc) {
      throw new NotFoundException('Document not found');
    }

    if (isFromOtherProvider(doc, this.vectorStore.provider)) {
      throw new BadRequestException(DOCUMENT_FAILURE.OTHER_PROVIDER);
    }

    if (doc.status !== DocumentStatus.READY) {
      throw new BadRequestException(
        doc.status === DocumentStatus.PROCESSING
          ? 'That document is still being processed'
          : 'That document failed to process and cannot be searched',
      );
    }

    return { id: doc._id.toString(), fileName: doc.fileName };
  }

  async search(
    userId: string,
    query: string,
    options: { documentId?: string; signal?: AbortSignal } = {},
  ): Promise<DocumentSearchResult> {
    const ownerId = new Types.ObjectId(userId);
    const readyFilter: Record<string, unknown> = {
      userId: ownerId,
      status: DocumentStatus.READY,
    };

    if (options.documentId) {
      await this.getReadyDocument(userId, options.documentId);
      readyFilter._id = new Types.ObjectId(options.documentId);
    }

    // Only documents whose chunks live in the active store can answer.
    const ready = (
      await this.documentModel
        .find(readyFilter)
        .select({ _id: 1, status: 1, vectorProvider: 1 })
        .lean<LeanDocument[]>()
        .exec()
    ).filter((doc) => !isFromOtherProvider(doc, this.vectorStore.provider));

    if (ready.length === 0) {
      return { searchedDocuments: 0, passages: [] };
    }

    const [vector] = await this.gemini.embed(
      [
        embeddingQueryText(
          query.slice(0, DOCUMENT_LIMITS.SEARCH_QUERY_MAX_LENGTH),
        ),
      ],
      options.signal,
    );
    const matches = await this.vectorStore.search(userId, vector, {
      documentId: options.documentId,
      limit: DOCUMENT_LIMITS.SEARCH_RESULTS,
    });

    // Ignore stale vectors of documents deleted or not ready.
    const readyIds = new Set(ready.map((doc) => doc._id.toString()));

    return {
      searchedDocuments: ready.length,
      passages: matches
        .filter((match) => readyIds.has(match.documentId))
        .map((match: DocumentChunkMatch) => ({
          documentId: match.documentId,
          fileName: match.fileName,
          page: match.page,
          text: match.text,
          score: Math.round(match.score * 1000) / 1000,
        })),
    };
  }
}
