import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RefreshSessionDocument =
  HydratedDocument<RefreshSession>;

@Schema({
  collection: 'refresh_sessions',
  timestamps: true,
})
export class RefreshSession {
  @Prop({
    required: true,
    type: Types.ObjectId,
    ref: 'User',
    index: true,
  })
  userId!: Types.ObjectId;

  @Prop({
    required: true,
    unique: true,
    index: true,
  })
  jti!: string;

  @Prop({
    required: true,
  })
  tokenHash!: string;

  /** MongoDB deletes the record after this moment (TTL index, see RefreshSessionService). */
  @Prop({
    required: true,
  })
  expiresAt!: Date;

  /** All sessions rotated from one sign-in. Missing on old records (= jti). */
  @Prop({
    index: true,
  })
  familyId?: string;

  /** When this token was exchanged for a new one (null = never, or logged out). */
  @Prop({
    type: Date,
    default: null,
  })
  rotatedAt!: Date | null;

  @Prop({
    type: Date,
    default: null,
  })
  revokedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const RefreshSessionSchema =
  SchemaFactory.createForClass(RefreshSession);
