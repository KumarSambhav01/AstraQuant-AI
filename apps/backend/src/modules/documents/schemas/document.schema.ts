import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

import {
  VECTOR_PROVIDERS,
  type VectorProvider,
} from '../../../infrastructure/vector/vector-store.types';
import { DOCUMENT_LIMITS, DocumentStatus } from '../documents.constants';

export type StoredDocumentDocument = HydratedDocument<StoredDocument>;

/** An uploaded PDF. The file itself is not kept: only its chunks in the vector store. */
@Schema({ collection: 'documents', timestamps: true })
export class StoredDocument {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    maxlength: DOCUMENT_LIMITS.FILE_NAME_MAX_LENGTH,
  })
  fileName!: string;

  @Prop({ required: true, min: 1 })
  sizeBytes!: number;

  /** SHA-256 of the file, for the per-user duplicate check. */
  @Prop({ required: true })
  sha256!: string;

  @Prop({
    required: true,
    type: String,
    enum: Object.values(DocumentStatus),
    default: DocumentStatus.PROCESSING,
  })
  status!: DocumentStatus;

  @Prop({ type: String, default: null })
  failureReason!: string | null;

  @Prop({ type: Number, default: null })
  pageCount!: number | null;

  @Prop({ type: Number, default: null })
  chunkCount!: number | null;

  @Prop({ type: Date, default: null })
  processedAt!: Date | null;

  /** Store holding the chunks (VECTOR_PROVIDER at upload); null = Qdrant. */
  @Prop({ type: String, enum: [...VECTOR_PROVIDERS, null], default: null })
  vectorProvider!: VectorProvider | null;

  createdAt!: Date;

  updatedAt!: Date;
}

export const StoredDocumentSchema =
  SchemaFactory.createForClass(StoredDocument);

StoredDocumentSchema.index({ userId: 1, sha256: 1 }, { unique: true });
StoredDocumentSchema.index({ userId: 1, createdAt: -1 });
StoredDocumentSchema.index({ status: 1 });
