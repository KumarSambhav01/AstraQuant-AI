import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';

import {
  EmailToken,
  EmailTokenDocument,
  EmailTokenPurpose,
} from './email-token.schema';

export const EMAIL_TOKEN_TTL_MS: Record<EmailTokenPurpose, number> = {
  [EmailTokenPurpose.RESET_PASSWORD]: 60 * 60 * 1000,
  [EmailTokenPurpose.VERIFY_EMAIL]: 24 * 60 * 60 * 1000,
};

// 256 random bits: a fast hash is enough, there is nothing to guess.
const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class EmailTokenService {
  constructor(
    @InjectModel(EmailToken.name)
    private readonly model: Model<EmailTokenDocument>,
  ) {}

  /** A new link replaces the user's earlier one for the same purpose. */
  async issue(userId: string, purpose: EmailTokenPurpose): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const ownerId = new Types.ObjectId(userId);

    await this.model.deleteMany({ userId: ownerId, purpose }).exec();
    await this.model.create({
      userId: ownerId,
      purpose,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS[purpose]),
    });

    return token;
  }

  /** Deletes the token as it is read, so a link works exactly once. */
  async consume(
    token: string,
    purpose: EmailTokenPurpose,
  ): Promise<string | null> {
    const found = await this.model
      .findOneAndDelete({
        tokenHash: hashToken(token),
        purpose,
        expiresAt: { $gt: new Date() },
      })
      .exec();

    return found ? found.userId.toString() : null;
  }
}
