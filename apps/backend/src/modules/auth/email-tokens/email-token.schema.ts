import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export enum EmailTokenPurpose {
  RESET_PASSWORD = 'reset-password',
  VERIFY_EMAIL = 'verify-email',
}

export type EmailTokenDocument = HydratedDocument<EmailToken>;

/** One-time links sent by email. Only a SHA-256 hash of the token is stored. */
@Schema({ collection: 'email_tokens', timestamps: true })
export class EmailToken {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({ required: true, type: String, enum: EmailTokenPurpose })
  purpose!: EmailTokenPurpose;

  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true })
  expiresAt!: Date;
}

export const EmailTokenSchema = SchemaFactory.createForClass(EmailToken);

EmailTokenSchema.index({ userId: 1, purpose: 1 });
EmailTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
