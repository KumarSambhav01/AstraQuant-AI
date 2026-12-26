import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';

import { env } from '@astraquant/shared-config';

import { ExchangeRatesService } from '../currency/exchange-rates.service';
import { UserService } from '../users';
import type { ProfileChanges, UserDocument } from '../users';
import {
  ASSISTANT_NAME_PATTERN,
  DEFAULT_ASSISTANT_NAME,
} from '../users/user.schema';
import type { UserProfileResponse } from './dto/account.dto';
import { RefreshSessionService } from './sessions';

interface RefreshPayload {
  sub: string;
  jti: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly refreshSessionService: RefreshSessionService,
    private readonly exchangeRates: ExchangeRatesService,
  ) {}

  /** USD is always allowed; any other code must be in the provider's list. */
  private async assertSupportedCurrency(code: string): Promise<string> {
    const currency = code.trim().toUpperCase();

    if (currency === 'USD') return currency;

    const { rates } = await this.exchangeRates.getRates();

    if (!Object.prototype.hasOwnProperty.call(rates, currency)) {
      throw new BadRequestException(`Unsupported currency: ${currency}`);
    }

    return currency;
  }

  async register(
    name: string,
    email: string,
    password: string,
  ): Promise<AuthTokens> {
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser =
      await this.userService.existsByEmail(normalizedEmail);

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const user = await this.userService.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    return this.generateTokens(user.id);
  }

  async login(
    email: string,
    password: string,
  ): Promise<AuthTokens> {
    const user = await this.userService.findByEmail(email);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await argon2.verify(
      user.passwordHash,
      password,
    );

    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.generateTokens(user.id);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: RefreshPayload;

    try {
      payload =
        await this.jwtService.verifyAsync<RefreshPayload>(
          refreshToken,
          {
            secret: env.JWT_REFRESH_SECRET,
          },
        );
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired refresh token',
      );
    }

    if (!payload.sub || !payload.jti) {
      throw new UnauthorizedException(
        'Invalid refresh token',
      );
    }

    const session =
      await this.refreshSessionService.findActiveByJti(
        payload.jti,
      );

    if (!session) {
      throw new UnauthorizedException(
        'Refresh token has been revoked',
      );
    }

    const valid = await argon2.verify(
      session.tokenHash,
      refreshToken,
    );

    if (!valid) {
      await this.refreshSessionService.revokeByJti(
        payload.jti,
      );

      throw new UnauthorizedException(
        'Invalid refresh token',
      );
    }

    const user = await this.userService.findById(payload.sub);

    if (!user || !user.isActive) {
      await this.refreshSessionService.revokeByJti(
        payload.jti,
      );

      throw new UnauthorizedException(
        'Invalid refresh token',
      );
    }

    await this.refreshSessionService.revokeByJti(
      payload.jti,
    );

    return this.generateTokens(user.id);
  }

  async logout(refreshToken: string): Promise<void> {
    let payload: RefreshPayload;

    try {
      payload =
        await this.jwtService.verifyAsync<RefreshPayload>(
          refreshToken,
          {
            secret: env.JWT_REFRESH_SECRET,
          },
        );
    } catch {
      return;
    }

    if (payload.jti) {
      await this.refreshSessionService.revokeByJti(
        payload.jti,
      );
    }
  }

  toProfile(user: UserDocument): UserProfileResponse {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      displayCurrency: user.displayCurrency ?? 'USD',
      tourStatus: user.tourStatus ?? 'pending',
      checklistHidden: user.checklistHidden ?? false,
      assistantName: user.assistantName ?? DEFAULT_ASSISTANT_NAME,
      voiceHelp: user.voiceHelp ?? false,
      voiceWelcomeSeen: user.voiceWelcomeSeen ?? false,
      whatsNewSeen: user.whatsNewSeen ?? '',
      isActive: user.isActive,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async updateProfile(
    userId: string,
    changes: ProfileChanges,
  ): Promise<UserProfileResponse> {
    const update: ProfileChanges = {};

    if (changes.name !== undefined) update.name = changes.name.trim();
    if (changes.tourStatus !== undefined) update.tourStatus = changes.tourStatus;
    if (changes.checklistHidden !== undefined) {
      update.checklistHidden = changes.checklistHidden;
    }
    if (changes.assistantName !== undefined) {
      const assistantName = changes.assistantName.trim().normalize('NFC');

      if (!ASSISTANT_NAME_PATTERN.test(assistantName)) {
        throw new BadRequestException(
          'Assistant name must be 2–20 letters (any language), without spaces, digits or symbols',
        );
      }

      update.assistantName = assistantName;
    }
    if (changes.voiceHelp !== undefined) update.voiceHelp = changes.voiceHelp;
    if (changes.voiceWelcomeSeen !== undefined) {
      update.voiceWelcomeSeen = changes.voiceWelcomeSeen;
    }
    if (changes.whatsNewSeen !== undefined) {
      update.whatsNewSeen = changes.whatsNewSeen;
    }

    if (changes.displayCurrency !== undefined) {
      update.displayCurrency = await this.assertSupportedCurrency(
        changes.displayCurrency,
      );
    }

    if (Object.keys(update).length === 0) {
      throw new BadRequestException('Nothing to update');
    }

    const user = await this.userService.updateProfile(userId, update);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toProfile(user);
  }

  /**
   * Verifies the current password, stores the new hash, revokes every
   * refresh session (other devices are signed out once their access token
   * is rejected by the guard) and returns fresh tokens for this device.
   * A wrong current password is a 400, not a 401, so clients don't treat
   * it as an expired session.
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthTokens> {
    const user = await this.userService.findByIdWithPassword(userId);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid access token');
    }

    const valid = await argon2.verify(user.passwordHash, currentPassword);

    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'New password must be different from the current one',
      );
    }

    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
    });

    // Whole seconds: tokens issued right after this (same second) stay valid.
    const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);

    await this.userService.updatePassword(userId, passwordHash, changedAt);
    await this.refreshSessionService.revokeAllForUser(userId);

    return this.generateTokens(userId);
  }

  private async generateTokens(
    userId: string,
  ): Promise<AuthTokens> {
    const jti = randomUUID();

    const accessToken = await this.jwtService.signAsync(
      {
        sub: userId,
      },
      {
        secret: env.JWT_ACCESS_SECRET,
        expiresIn: '15m',
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: userId,
        jti,
      },
      {
        secret: env.JWT_REFRESH_SECRET,
        expiresIn: '7d',
      },
    );

    const tokenHash = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    );

    await this.refreshSessionService.create(
      userId,
      jti,
      tokenHash,
      expiresAt,
    );

    return {
      accessToken,
      refreshToken,
    };
  }
}
