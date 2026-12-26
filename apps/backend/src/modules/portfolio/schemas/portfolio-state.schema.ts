import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type PortfolioStateDocument = HydratedDocument<PortfolioState>;

/**
 * One document per user. Every portfolio write bumps `version` inside the
 * same MongoDB transaction as the insert/delete, so two concurrent writes
 * for the same user conflict on this document and one of them is retried
 * after seeing the other's result (no lost oversell checks).
 */
@Schema({
  collection: 'portfolio_states',
  timestamps: true,
})
export class PortfolioState {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({ required: true, type: Number, min: 0 })
  version!: number;

  createdAt!: Date;

  updatedAt!: Date;
}

export const PortfolioStateSchema =
  SchemaFactory.createForClass(PortfolioState);

PortfolioStateSchema.index({ userId: 1 }, { unique: true });
