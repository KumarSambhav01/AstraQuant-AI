import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';

import { env } from '@astraquant/shared-config';

import { MailService } from '../../infrastructure/mail';
import { ExchangeRatesService } from '../currency/exchange-rates.service';
import { UserService } from '../users';
import type { ProfileChanges, UserDocument } from '../users';
import {
  ASSISTANT_NAME_PATTERN,
  DEFAULT_ASSISTANT_NAME,
} from '../users/user.schema';
import { AccountDeletionService } from './account-deletion.service';
import { EmailTokenPurpose, EmailTokenService } from './email-tokens';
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
  private readonly logger = new Logger(AuthService.name);
  /** Checked when the email is unknown, so login always takes as long. */
  private readonly decoyHash = argon2.hash(randomUUID(), {
    type: argon2.argon2id,
  });

  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly refreshSessionService: RefreshSessionService,
    private readonly exchangeRates: ExchangeRatesService,
    private readonly emailTokens: EmailTokenService,
    private readonly mail: MailService,
    private readonly accountDeletion: AccountDeletionService,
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

    // In the background: a slow or failing email never blocks signing up.
    void this.sendVerificationEmail(user);

    return this.generateTokens(user.id);
  }

  async login(
    email: string,
    password: string,
  ): Promise<AuthTokens> {
    const user = await this.userService.findByEmail(email);

    // Always one password check, so the response time doesn't reveal whether
    // the email has an account.
    const passwordValid = await argon2.verify(
      user?.passwordHash ?? (await this.decoyHash),
      password,
    );

    if (!user || !user.isActive || !passwordValid) {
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

    const claim = await this.refreshSessionService.claimForRotation(
      payload.jti,
    );

    if (claim.status === 'just-rotated') {
      // Another tab won the race; its new cookie is there for a retry.
      throw new ConflictException('Session was just refreshed. Try again.');
    }

    if (claim.status === 'reused') {
      this.logger.warn(
        'A used refresh token was presented again; its sessions were ended',
      );
    }

    if (claim.status !== 'claimed') {
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    const { session } = claim;
    const [valid, user] = await Promise.all([
      argon2.verify(session.tokenHash, refreshToken),
      this.userService.findById(payload.sub),
    ]);

    if (
      !valid ||
      !user ||
      !user.isActive ||
      session.userId.toString() !== payload.sub
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.generateTokens(user.id, session.familyId ?? session.jti);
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
      emailAvailable: this.mail.isConfigured(),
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

  /**
   * Emails a reset link if the account exists. The answer is the same either
   * way and doesn't wait, so it can't be used to look up emails.
   */
  requestPasswordReset(email: string): void {
    this.assertMailAvailable();

    void this.sendPasswordReset(email).catch((error: unknown) => {
      this.logger.error(
        `Password reset email failed: ${error instanceof Error ? error.name : 'unknown error'}`,
      );
    });
  }

  private async sendPasswordReset(email: string): Promise<void> {
    const user = await this.userService.findByEmail(email);

    if (!user || !user.isActive) return;

    const token = await this.emailTokens.issue(
      user._id.toString(),
      EmailTokenPurpose.RESET_PASSWORD,
    );

    await this.mail.send({
      to: user.email,
      subject: 'Reset your AstraQuant AI password',
      text: `Hello ${user.name},\n\nUse the button below to choose a new password. The link works once and expires in 1 hour.\n\nIf you did not ask for this, ignore this email. Your password stays the same.`,
      link: {
        label: 'Choose a new password',
        // After "#", so the token never reaches a server log or a referrer.
        url: `${this.mail.frontendUrl()}/reset-password#token=${token}`,
      },
    });
  }

  /** Sets the new password and signs out every device. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const userId = await this.emailTokens.consume(
      token,
      EmailTokenPurpose.RESET_PASSWORD,
    );
    const user = userId ? await this.userService.findById(userId) : null;

    if (!user || !user.isActive) {
      throw new BadRequestException(
        'This reset link is no longer valid. Ask for a new one.',
      );
    }

    const id = user._id.toString();
    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
    });

    await this.userService.updatePassword(
      id,
      passwordHash,
      new Date(Math.floor(Date.now() / 1000) * 1000),
    );
    await this.refreshSessionService.revokeAllForUser(id);
    // Opening the link proved that the address is theirs.
    await this.userService.markEmailVerified(id);
  }

  async verifyEmail(token: string): Promise<void> {
    const userId = await this.emailTokens.consume(
      token,
      EmailTokenPurpose.VERIFY_EMAIL,
    );

    if (!userId) {
      throw new BadRequestException(
        'This link is no longer valid. Ask for a new one in Settings.',
      );
    }

    await this.userService.markEmailVerified(userId);
  }

  async resendVerification(user: UserDocument): Promise<void> {
    if (user.emailVerified) {
      throw new BadRequestException('Your email is already confirmed');
    }

    this.assertMailAvailable();

    if (!(await this.sendVerificationEmail(user))) {
      throw new ServiceUnavailableException(
        'The email could not be sent. Please try again later.',
      );
    }
  }

  private async sendVerificationEmail(user: UserDocument): Promise<boolean> {
    if (!this.mail.isConfigured()) return false;

    try {
      const token = await this.emailTokens.issue(
        user._id.toString(),
        EmailTokenPurpose.VERIFY_EMAIL,
      );

      return await this.mail.send({
        to: user.email,
        subject: 'Confirm your email for AstraQuant AI',
        text: `Hello ${user.name},\n\nPlease confirm that this email address is yours. The link expires in 24 hours.\n\nIf you did not create an account, ignore this email.`,
        link: {
          label: 'Confirm my email',
          url: `${this.mail.frontendUrl()}/verify-email#token=${token}`,
        },
      });
    } catch (error: unknown) {
      this.logger.error(
        `Verification email failed: ${error instanceof Error ? error.name : 'unknown error'}`,
      );

      return false;
    }
  }

  private assertMailAvailable(): void {
    if (!this.mail.isConfigured()) {
      throw new ServiceUnavailableException(
        'Email is not set up on this server yet, so links cannot be sent.',
      );
    }
  }

  /** Permanently deletes the user and all their data. */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.userService.findByIdWithPassword(userId);

    if (!user) {
      throw new UnauthorizedException('Invalid access token');
    }

    if (!(await argon2.verify(user.passwordHash, password))) {
      throw new BadRequestException('Password is incorrect');
    }

    await this.accountDeletion.deleteAccount(userId);
  }

  private async generateTokens(
    userId: string,
    familyId?: string,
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
      familyId ?? jti,
    );

    return {
      accessToken,
      refreshToken,
    };
  }
}
