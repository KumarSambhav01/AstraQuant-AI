import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  HydratedDocument,
  Schema as MongooseSchema,
  Types,
} from 'mongoose';

import { TransactionType } from '../portfolio.constants';

export type PortfolioTransactionDocument =
  HydratedDocument<PortfolioTransaction>;

/**
 * A single BUY or SELL. Transactions are the only source of truth:
 * holdings, cost basis and P/L are derived by replaying them in
 * (executedAt, _id) order, so deleting one just means replaying again.
 */
@Schema({
  collection: 'portfolio_transactions',
  timestamps: true,
})
export class PortfolioTransaction {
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

  @Prop({
    required: true,
    type: String,
    enum: Object.values(TransactionType),
  })
  type!: TransactionType;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  quantity!: Types.Decimal128;

  @Prop({ required: true, type: MongooseSchema.Types.Decimal128 })
  price!: Types.Decimal128;

  @Prop({
    required: true,
    type: MongooseSchema.Types.Decimal128,
    default: () => Types.Decimal128.fromString('0'),
  })
  fees!: Types.Decimal128;

  @Prop({ required: true, type: Date })
  executedAt!: Date;

  /** The stock's own currency for price and fees (ISO 4217). Older records: USD. */
  @Prop({ type: String, default: 'USD', uppercase: true, match: /^[A-Z]{3}$/ })
  currency!: string;

  @Prop({ trim: true, maxlength: 500 })
  notes?: string;

  createdAt!: Date;

  updatedAt!: Date;
}

export const PortfolioTransactionSchema = SchemaFactory.createForClass(
  PortfolioTransaction,
);

// Full-portfolio replay (asc) and transaction history (desc).
PortfolioTransactionSchema.index({ userId: 1, executedAt: 1, _id: 1 });

// Per-symbol replay and symbol-filtered history.
PortfolioTransactionSchema.index({
  userId: 1,
  symbol: 1,
  executedAt: 1,
  _id: 1,
});
