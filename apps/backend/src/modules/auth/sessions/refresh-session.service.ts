import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  RefreshSession,
  RefreshSessionDocument,
} from './refresh-session.schema';

/** Two tabs may send the same token at once: within this time it isn't theft. */
export const ROTATION_GRACE_MS = 30_000;

export type RotationClaim =
  | { status: 'claimed'; session: RefreshSessionDocument }
  /** Another request rotated this token moments ago. */
  | { status: 'just-rotated' }
  /** An already exchanged token came back: its whole family is revoked. */
  | { status: 'reused' }
  | { status: 'invalid' };

const EXPIRY_INDEX = 'expiresAt_1';

@Injectable()
export class RefreshSessionService implements OnModuleInit {
  private readonly logger = new Logger(RefreshSessionService.name);

  constructor(
    @InjectModel(RefreshSession.name)
    private readonly refreshSessionModel: Model<RefreshSessionDocument>,
  ) {}

  /** Never blocks or fails startup: without the index, old records just stay. */
  onModuleInit(): void {
    void this.ensureExpiryIndex().catch((error: unknown) => {
      this.logger.warn(
        `Could not create the session expiry index: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  }

  /**
   * TTL index: MongoDB removes sessions once they expire. Older databases
   * have a plain index of the same name, which must be replaced.
   */
  async ensureExpiryIndex(): Promise<void> {
    await this.refreshSessionModel.createCollection();

    const { collection } = this.refreshSessionModel;
    const existing = (await collection.indexes()).find(
      (index) => index.name === EXPIRY_INDEX,
    );

    if (existing?.expireAfterSeconds === 0) return;
    if (existing) await collection.dropIndex(EXPIRY_INDEX);

    await collection.createIndex(
      { expiresAt: 1 },
      { name: EXPIRY_INDEX, expireAfterSeconds: 0 },
    );
  }

  async create(
    userId: string,
    jti: string,
    tokenHash: string,
    expiresAt: Date,
    familyId: string = jti,
  ): Promise<RefreshSessionDocument> {
    return this.refreshSessionModel.create({
      userId: new Types.ObjectId(userId),
      jti,
      tokenHash,
      expiresAt,
      familyId,
      revokedAt: null,
      rotatedAt: null,
    });
  }

  /**
   * Checks and retires a token in one atomic update, so only one of several
   * simultaneous requests can exchange it.
   */
  async claimForRotation(jti: string): Promise<RotationClaim> {
    const now = new Date();
    const session = await this.refreshSessionModel
      .findOneAndUpdate(
        { jti, revokedAt: null, expiresAt: { $gt: now } },
        { $set: { revokedAt: now, rotatedAt: now } },
        { new: true },
      )
      .exec();

    if (session) return { status: 'claimed', session };

    const used = await this.refreshSessionModel.findOne({ jti }).exec();

    // Unknown, expired, logged out or ended by a password change.
    if (!used?.rotatedAt) return { status: 'invalid' };

    if (now.getTime() - used.rotatedAt.getTime() <= ROTATION_GRACE_MS) {
      return { status: 'just-rotated' };
    }

    await this.revokeFamily(used.familyId ?? used.jti);

    return { status: 'reused' };
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.refreshSessionModel
      .updateMany(
        { familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      )
      .exec();
  }

  async revokeByJti(jti: string): Promise<void> {
    await this.refreshSessionModel.updateOne(
      {
        jti,
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
    ).exec();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshSessionModel.updateMany(
      {
        userId: new Types.ObjectId(userId),
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
    ).exec();
  }
}