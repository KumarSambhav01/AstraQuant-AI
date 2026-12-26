import { createHash } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { GeminiClient } from '../../infrastructure/ai';
import {
  VectorStoreService,
  VectorStoreUnavailableError,
} from '../../infrastructure/vector';

import { DocumentProcessorService } from './document-processor.service';
import {
  DOCUMENT_FAILURE,
  DOCUMENT_LIMITS,
  DocumentStatus,
  chunksProviderOf,
  isFromOtherProvider,
} from './documents.constants';
import { DocumentResponse } from './dto/document-response.dto';
import { hasPdfSignature } from './pdf-text';
import {
  StoredDocument,
  StoredDocumentDocument,
} from './schemas/document.schema';

/** The parts of an uploaded file the service needs (multer's shape). */
export interface UploadedPdf {
  originalname: string;
  size: number;
  buffer: Buffer;
}

export type LeanDocument = StoredDocument & { _id: Types.ObjectId };

const UNAVAILABLE_MESSAGE =
  'Documents are temporarily unavailable. Please try again shortly.';

const MONGO_DUPLICATE_KEY = 11000;

export function parseDocumentId(id: string): Types.ObjectId {
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    throw new NotFoundException('Document not found');
  }

  return new Types.ObjectId(id);
}

/** Upload, list, get and delete, always scoped to the JWT user. */
@Injectable()
export class DocumentsService implements OnModuleInit {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    @InjectModel(StoredDocument.name)
    private readonly documentModel: Model<StoredDocumentDocument>,
    private readonly processor: DocumentProcessorService,
    private readonly vectorStore: VectorStoreService,
    private readonly gemini: GeminiClient,
  ) {}

  /** Jobs live in memory, so anything still "processing" at startup is lost. */
  async onModuleInit(): Promise<void> {
    try {
      const result = await this.documentModel
        .updateMany(
          { status: DocumentStatus.PROCESSING },
          {
            $set: {
              status: DocumentStatus.FAILED,
              failureReason: DOCUMENT_FAILURE.INTERRUPTED,
              processedAt: new Date(),
            },
          },
        )
        .exec();

      if (result.modifiedCount > 0) {
        this.logger.warn(
          `Marked ${result.modifiedCount} interrupted document(s) as failed`,
        );
      }
    } catch (error) {
      this.logger.error(`Startup document recovery failed: ${String(error)}`);
    }
  }

  /** Document routes need Gemini and the selected vector store configured. */
  assertConfigured(): void {
    if (!this.gemini.isConfigured() || !this.vectorStore.isConfigured()) {
      throw new ServiceUnavailableException(
        'Documents are not configured on this server',
      );
    }
  }

  async upload(
    userId: string,
    file: UploadedPdf | undefined,
  ): Promise<DocumentResponse> {
    this.assertConfigured();

    if (!file || file.size === 0) {
      throw new BadRequestException('Choose a PDF file to upload');
    }

    if (file.size > DOCUMENT_LIMITS.MAX_FILE_BYTES) {
      throw new PayloadTooLargeException('PDF must be 10 MB or smaller');
    }

    const fileName = this.cleanFileName(file.originalname);

    if (
      !fileName.toLowerCase().endsWith('.pdf') ||
      !hasPdfSignature(file.buffer)
    ) {
      throw new BadRequestException('Only PDF files can be uploaded');
    }

    const ownerId = new Types.ObjectId(userId);
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');

    const duplicate = await this.documentModel
      .findOne({ userId: ownerId, sha256 })
      .select({ fileName: 1, status: 1, vectorProvider: 1 })
      .lean<LeanDocument>()
      .exec();

    // A copy indexed by the other vector store is replaced, not a 409.
    if (duplicate && !isFromOtherProvider(duplicate, this.vectorStore.provider)) {
      throw this.duplicateError(duplicate.fileName);
    }

    const count =
      (await this.documentModel.countDocuments({ userId: ownerId })) -
      (duplicate ? 1 : 0);

    if (count >= DOCUMENT_LIMITS.MAX_DOCUMENTS_PER_USER) {
      throw new BadRequestException(
        `You can keep up to ${DOCUMENT_LIMITS.MAX_DOCUMENTS_PER_USER} documents. Delete one to upload another.`,
      );
    }

    await this.ensureVectorStore();

    if (duplicate) {
      // "Please upload again": the new upload replaces the old copy.
      await this.removeOtherProviderDocument(userId, duplicate);
    }

    let created: StoredDocumentDocument;

    try {
      created = await this.documentModel.create({
        userId: ownerId,
        fileName,
        sizeBytes: file.size,
        sha256,
        status: DocumentStatus.PROCESSING,
        vectorProvider: this.vectorStore.provider,
      });
    } catch (error) {
      if ((error as { code?: number }).code === MONGO_DUPLICATE_KEY) {
        throw this.duplicateError(fileName);
      }
      throw error;
    }

    this.processor.enqueue({
      documentId: created._id.toString(),
      userId,
      fileName,
      buffer: file.buffer,
    });

    return this.toResponse(created.toObject());
  }

  async list(userId: string): Promise<DocumentResponse[]> {
    this.assertConfigured();

    const docs = await this.documentModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1, _id: -1 })
      .lean<LeanDocument[]>()
      .exec();

    return docs.map((doc) => this.toResponse(doc));
  }

  async get(userId: string, id: string): Promise<DocumentResponse> {
    this.assertConfigured();

    return this.toResponse(await this.findOwned(userId, id));
  }

  /** Chunks first: if the vector store is down nothing is deleted (503). */
  async remove(userId: string, id: string): Promise<void> {
    this.assertConfigured();

    const doc = await this.findOwned(userId, id);

    if (chunksProviderOf(doc) !== this.vectorStore.provider) {
      await this.removeOtherProviderDocument(userId, doc);
      return;
    }

    try {
      await this.vectorStore.deleteDocument(userId, doc._id.toString());
    } catch (error) {
      if (error instanceof VectorStoreUnavailableError) {
        throw new ServiceUnavailableException(UNAVAILABLE_MESSAGE);
      }
      throw error;
    }

    await this.documentModel
      .deleteOne({ _id: doc._id, userId: new Types.ObjectId(userId) })
      .exec();
  }

  async findOwned(userId: string, id: string): Promise<LeanDocument> {
    const doc = await this.documentModel
      .findOne({
        _id: parseDocumentId(id),
        userId: new Types.ObjectId(userId),
      })
      .lean<LeanDocument>()
      .exec();

    if (!doc) {
      throw new NotFoundException('Document not found');
    }

    return doc;
  }

  /**
   * A document indexed by the store that is no longer selected: its chunks
   * are removed there on a best-effort basis (the active store never sees
   * them), then the record goes.
   */
  private async removeOtherProviderDocument(
    userId: string,
    doc: LeanDocument,
  ): Promise<void> {
    await this.vectorStore.deleteFromProvider(
      chunksProviderOf(doc),
      userId,
      doc._id.toString(),
    );
    await this.documentModel
      .deleteOne({ _id: doc._id, userId: new Types.ObjectId(userId) })
      .exec();
  }

  private async ensureVectorStore(): Promise<void> {
    try {
      await this.vectorStore.assertAvailable();
    } catch {
      throw new ServiceUnavailableException(UNAVAILABLE_MESSAGE);
    }
  }

  private duplicateError(existingName: string): ConflictException {
    return new ConflictException(
      `You already uploaded this file (as "${existingName}"). Delete it first to upload it again.`,
    );
  }

  /**
   * Multer reports the name as latin1; browsers send UTF-8. Also strips
   * paths and control characters.
   */
  private cleanFileName(raw: string): string {
    const utf8 = Buffer.from(raw, 'latin1').toString('utf8');
    const name = (utf8.includes('\uFFFD') ? raw : utf8)
      .split(/[\\/]/)
      .pop()!
      .replace(/\p{Cc}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
    const max = DOCUMENT_LIMITS.FILE_NAME_MAX_LENGTH;

    if (!name) return 'document.pdf';

    return name.length > max ? `${name.slice(0, max - 4)}.pdf` : name;
  }

  /** Documents indexed by the other vector store show as "upload again". */
  toResponse(doc: LeanDocument): DocumentResponse {
    const stale = isFromOtherProvider(doc, this.vectorStore.provider);

    return {
      id: doc._id.toString(),
      fileName: doc.fileName,
      sizeBytes: doc.sizeBytes,
      status: stale ? DocumentStatus.FAILED : doc.status,
      failureReason: stale
        ? DOCUMENT_FAILURE.OTHER_PROVIDER
        : (doc.failureReason ?? null),
      pageCount: doc.pageCount ?? null,
      chunkCount: doc.chunkCount ?? null,
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
      processedAt: doc.processedAt
        ? new Date(doc.processedAt).toISOString()
        : null,
    };
  }
}
