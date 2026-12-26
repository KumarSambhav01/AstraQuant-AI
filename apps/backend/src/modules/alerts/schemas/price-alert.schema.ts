import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

import { AlertDirection, AlertStatus } from '../alerts.constants';

export type PriceAlertDocument = HydratedDocument<PriceAlert>;

/**
 * Fires once when the price crosses the target, then stays "triggered".
 * The active → triggered switch is a conditional update, so only one
 * checker can ever claim (and notify for) an alert.
 */
@Schema({ collection: 'price_alerts', timestamps: true })
export class PriceAlert {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({
    required: true,
    uppercase: true,
    trim: true,
    minlength: 1,
    maxlength: 20,
  })
  symbol!: string;

  @Prop({ required: true, type: String, enum: Object.values(AlertDirection) })
  direction!: AlertDirection;

  /** Currency of targetPrice and triggeredPrice: the stock's own. Older alerts: USD. */
  @Prop({ type: String, default: 'USD', uppercase: true, match: /^[A-Z]{3}$/ })
  currency!: string;

  /** Stored normalised ("200", not "200.00") so duplicates compare equal. */
  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  targetPrice!: Types.Decimal128;

  @Prop({
    required: true,
    type: String,
    enum: Object.values(AlertStatus),
    default: AlertStatus.ACTIVE,
  })
  status!: AlertStatus;

  @Prop({ type: Date, default: null })
  triggeredAt!: Date | null;

  @Prop({ type: MongooseSchema.Types.Decimal128, default: null })
  triggeredPrice!: Types.Decimal128 | null;

  /** Last scheduled check that got a quote; least recent goes first. */
  @Prop({ type: Date, default: null })
  lastCheckedAt!: Date | null;

  createdAt!: Date;

  updatedAt!: Date;
}

export const PriceAlertSchema = SchemaFactory.createForClass(PriceAlert);

// User's list and active count.
PriceAlertSchema.index({ userId: 1, status: 1, createdAt: -1 });

// Scheduled checks: active alerts grouped by symbol.
PriceAlertSchema.index({ status: 1, symbol: 1 });

// An exact duplicate of an active alert is rejected (409).
PriceAlertSchema.index(
  { userId: 1, symbol: 1, direction: 1, targetPrice: 1 },
  {
    unique: true,
    partialFilterExpression: { status: AlertStatus.ACTIVE },
  },
);
