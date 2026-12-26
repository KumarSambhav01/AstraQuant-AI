import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';

import { VectorStoreService } from '../../infrastructure/vector';

/** Every collection whose records carry the owner's `userId`. */
export const USER_OWNED_COLLECTIONS = [
  'refresh_sessions',
  'email_tokens',
  'watchlists',
  'portfolio_transactions',
  'portfolio_states',
  'ai_conversations',
  'documents',
  'document_chunks',
  'price_alerts',
  'notifications',
] as const;

/** Removes a user and everything that belongs to them, all or nothing. */
@Injectable()
export class AccountDeletionService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly vectorStore: VectorStoreService,
  ) {}

  async deleteAccount(userId: string): Promise<void> {
    const ownerId = new Types.ObjectId(userId);
    const documents = await this.connection
      .collection('documents')
      .find({ userId: ownerId }, { projection: { vectorProvider: 1 } })
      .toArray();
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        // The user goes first: writes that check the user fail from here on.
        await this.connection
          .collection('users')
          .deleteOne({ _id: ownerId }, { session });

        for (const name of USER_OWNED_COLLECTIONS) {
          // document_chunks stores the id as text, the others as ObjectId.
          await this.connection
            .collection(name)
            .deleteMany({ userId: { $in: [ownerId, userId] } }, { session });
        }
      });
    } finally {
      await session.endSession();
    }

    // Vectors kept outside MongoDB (only when Qdrant was used).
    for (const doc of documents) {
      if (doc.vectorProvider !== 'atlas') {
        await this.vectorStore.deleteFromProvider(
          'qdrant',
          userId,
          doc._id.toString(),
        );
      }
    }
  }
}
