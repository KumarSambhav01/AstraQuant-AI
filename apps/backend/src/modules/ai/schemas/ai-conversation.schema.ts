import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

import {
  AI_LIMITS,
  AiMessageRole,
  AiToolName,
  DEFAULT_CONVERSATION_TITLE,
} from '../ai.constants';

/** A tool call that fed an answer (shown as "data used"). */
@Schema({ _id: false })
export class AiMessageSource {
  @Prop({ required: true, type: String, enum: Object.values(AiToolName) })
  tool!: AiToolName;

  @Prop({ required: true, maxlength: 100 })
  label!: string;

  @Prop({ required: true })
  ok!: boolean;
}

export const AiMessageSourceSchema =
  SchemaFactory.createForClass(AiMessageSource);

@Schema()
export class AiMessage {
  _id!: Types.ObjectId;

  @Prop({ required: true, type: String, enum: Object.values(AiMessageRole) })
  role!: AiMessageRole;

  @Prop({ required: true })
  content!: string;

  @Prop({ type: [AiMessageSourceSchema], default: [] })
  sources!: AiMessageSource[];

  @Prop({ required: true, type: Date })
  createdAt!: Date;
}

export const AiMessageSchema = SchemaFactory.createForClass(AiMessage);

export type AiConversationDocument = HydratedDocument<AiConversation>;

/** One Copilot chat, owned by one user. Messages are embedded (capped). */
@Schema({ collection: 'ai_conversations', timestamps: true })
export class AiConversation {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    maxlength: AI_LIMITS.TITLE_MAX_LENGTH,
    default: DEFAULT_CONVERSATION_TITLE,
  })
  title!: string;

  @Prop({ type: [AiMessageSchema], default: [] })
  messages!: AiMessage[];

  @Prop({ required: true, default: 0 })
  messageCount!: number;

  /** Set when the chat was opened from a document: searches stay in it. */
  @Prop({ type: Types.ObjectId, default: null })
  documentId!: Types.ObjectId | null;

  /** File name at the time the chat started (shown in the header). */
  @Prop({ type: String, default: null })
  documentName!: string | null;

  createdAt!: Date;

  updatedAt!: Date;
}

export const AiConversationSchema =
  SchemaFactory.createForClass(AiConversation);

AiConversationSchema.index({ userId: 1, updatedAt: -1 });
