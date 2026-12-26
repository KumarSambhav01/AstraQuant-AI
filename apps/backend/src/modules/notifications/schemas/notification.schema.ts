import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

import { NotificationType } from '../notifications.constants';

export type NotificationDocument = HydratedDocument<Notification>;

/** An in-app message for one user. Unread while readAt is null. */
@Schema({ collection: 'notifications', timestamps: true })
export class Notification {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({ required: true, type: String, enum: Object.values(NotificationType) })
  type!: NotificationType;

  @Prop({ required: true, trim: true, maxlength: 200 })
  title!: string;

  @Prop({ required: true, trim: true, maxlength: 1000 })
  message!: string;

  @Prop({ uppercase: true, trim: true, maxlength: 20 })
  symbol?: string;

  /** The price alert that produced this notification (at most one each). */
  @Prop({ type: Types.ObjectId })
  alertId?: Types.ObjectId;

  @Prop({ type: Date, default: null })
  readAt!: Date | null;

  createdAt!: Date;

  updatedAt!: Date;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);

// Newest-first list and unread count.
NotificationSchema.index({ userId: 1, createdAt: -1, _id: -1 });
NotificationSchema.index({ userId: 1, readAt: 1 });

// Last line of defence against a double notification for one alert.
NotificationSchema.index(
  { alertId: 1 },
  { unique: true, partialFilterExpression: { alertId: { $exists: true } } },
);
