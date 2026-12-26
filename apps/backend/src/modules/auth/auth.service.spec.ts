jest.mock('argon2', () => ({
  argon2id: 2,
  hash: jest.fn((value: string) => Promise.resolve(`hash:${value}`)),
  verify: jest.fn((hash: string, value: string) =>
    Promise.resolve(hash === `hash:${value}`),
  ),
}));
jest.mock('@astraquant/shared-config', () => ({
  env: { JWT_ACCESS_SECRET: 'a', JWT_REFRESH_SECRET: 'r' },
}));
jest.mock('../users', () => ({ UserService: class {} }));
jest.mock('./sessions', () => ({ RefreshSessionService: class {} }));
jest.mock('./email-tokens', () => ({
  EmailTokenPurpose: {
    RESET_PASSWORD: 'reset-password',
    VERIFY_EMAIL: 'verify-email',
  },
  EmailTokenService: class {},
}));
jest.mock('./account-deletion.service', () => ({
  AccountDeletionService: class {},
}));
jest.mock('../../infrastructure/mail', () => ({ MailService: class {} }));
jest.mock('../currency/exchange-rates.service', () => ({
  ExchangeRatesService: class {},
}));

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';

import { AuthService } from './auth.service';

const USER_ID = '6765a1f0c2b1a2d3e4f50617';

function setup(passwordHash = 'hash:old-password', mailOn = true) {
  const user = {
    _id: { toString: () => USER_ID },
    id: USER_ID,
    name: 'Ada',
    email: 'ada@example.com',
    isActive: true,
    emailVerified: false,
    passwordHash,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
  const userService = {
    findByEmail: jest.fn((email: string) =>
      Promise.resolve(email === user.email ? user : null),
    ),
    findByEmailWithPassword: jest.fn((email: string) =>
      Promise.resolve(email === user.email ? user : null),
    ),
    findById: jest.fn().mockResolvedValue(user),
    markEmailVerified: jest.fn().mockResolvedValue(undefined),
    findByIdWithPassword: jest.fn().mockResolvedValue(user),
    updatePassword: jest.fn().mockResolvedValue(undefined),
    updateProfile: jest.fn(
      (_id: string, changes: Record<string, unknown>) =>
        Promise.resolve({ ...user, ...changes }),
    ),
  };
  const exchangeRates = {
    getRates: jest.fn().mockResolvedValue({
      base: 'USD',
      rates: { USD: '1', INR: '85.5', EUR: '0.92' },
    }),
  };
  const jwtService = {
    verifyAsync: jest.fn().mockResolvedValue({ sub: USER_ID, jti: 'j1', type: 'refresh' }),
    signAsync: jest.fn((payload: object) =>
      Promise.resolve(`token:${JSON.stringify(payload)}`),
    ),
  };
  const mail = {
    isConfigured: () => mailOn,
    frontendUrl: () => 'https://app.test',
    send: jest.fn().mockResolvedValue(true),
  };
  const emailTokens = {
    issue: jest.fn().mockResolvedValue('TOKEN'),
    consume: jest.fn().mockResolvedValue(USER_ID),
  };
  const accountDeletion = {
    deleteAccount: jest.fn().mockResolvedValue(undefined),
  };
  const sessions = {
    claimForRotation: jest.fn(),
    create: jest.fn().mockResolvedValue(undefined),
    revokeAllForUser: jest.fn().mockResolvedValue(undefined),
  };

  return {
    user,
    mail,
    emailTokens,
    accountDeletion,
    userService,
    sessions,
    exchangeRates,
    service: new AuthService(
      userService as never,
      jwtService as never,
      sessions as never,
      exchangeRates as never,
      emailTokens as never,
      mail as never,
      accountDeletion as never,
    ),
  };
}

describe('AuthService account settings', () => {
  it('changes the password, revokes every session, then issues new tokens', async () => {
    const ctx = setup();

    const tokens = await ctx.service.changePassword(
      USER_ID,
      'old-password',
      'new-password',
    );

    expect(ctx.userService.updatePassword).toHaveBeenCalledWith(
      USER_ID,
      'hash:new-password',
      expect.any(Date),
    );
    expect(ctx.sessions.revokeAllForUser).toHaveBeenCalledWith(USER_ID);
    // New session is created only after the old ones are revoked.
    expect(
      ctx.sessions.revokeAllForUser.mock.invocationCallOrder[0],
    ).toBeLessThan(ctx.sessions.create.mock.invocationCallOrder[0]);
    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toBeTruthy();
  });

  it('rejects a wrong current password with 400 and changes nothing', async () => {
    const ctx = setup();

    await expect(
      ctx.service.changePassword(USER_ID, 'wrong-password', 'new-password'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ctx.userService.updatePassword).not.toHaveBeenCalled();
    expect(ctx.sessions.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('rejects reusing the current password', async () => {
    const ctx = setup();

    await expect(
      ctx.service.changePassword(USER_ID, 'old-password', 'old-password'),
    ).rejects.toThrow(/different/);
  });

  it('updates the trimmed name only', async () => {
    const ctx = setup();

    const profile = await ctx.service.updateProfile(USER_ID, {
      name: '  Ada L  ',
    });

    expect(ctx.userService.updateProfile).toHaveBeenCalledWith(USER_ID, {
      name: 'Ada L',
    });
    expect(profile).toMatchObject({
      name: 'Ada L',
      email: 'ada@example.com',
      displayCurrency: 'USD',
    });
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('saves a display currency the rate provider lists', async () => {
    const ctx = setup();

    const profile = await ctx.service.updateProfile(USER_ID, {
      displayCurrency: 'inr',
    });

    expect(ctx.userService.updateProfile).toHaveBeenCalledWith(USER_ID, {
      displayCurrency: 'INR',
    });
    expect(profile.displayCurrency).toBe('INR');
  });

  it('rejects an unknown currency and an empty update', async () => {
    const ctx = setup();

    await expect(
      ctx.service.updateProfile(USER_ID, { displayCurrency: 'XYZ' }),
    ).rejects.toThrow(/Unsupported currency/);
    await expect(ctx.service.updateProfile(USER_ID, {})).rejects.toThrow(
      /Nothing to update/,
    );
    expect(ctx.userService.updateProfile).not.toHaveBeenCalled();
  });

  it('saves tour progress and the checklist choice, defaulting old profiles to pending', async () => {
    const ctx = setup();

    const profile = await ctx.service.updateProfile(USER_ID, {
      tourStatus: 'completed',
      checklistHidden: true,
    });

    expect(ctx.userService.updateProfile).toHaveBeenCalledWith(USER_ID, {
      tourStatus: 'completed',
      checklistHidden: true,
    });
    expect(profile).toMatchObject({ tourStatus: 'completed', checklistHidden: true });
    expect(ctx.exchangeRates.getRates).not.toHaveBeenCalled();

    const legacy = ctx.service.toProfile({
      _id: { toString: () => USER_ID },
      name: 'Ada',
      email: 'ada@example.com',
    } as never);

    expect(legacy).toMatchObject({ tourStatus: 'pending', checklistHidden: false, displayCurrency: 'USD' });
  });

  it('saves the assistant name in any script and the voice help choices', async () => {
    const ctx = setup();

    const profile = await ctx.service.updateProfile(USER_ID, {
      assistantName: ' जार्विस ',
      voiceHelp: true,
      voiceWelcomeSeen: true,
    });

    expect(ctx.userService.updateProfile).toHaveBeenCalledWith(USER_ID, {
      assistantName: 'जार्विस',
      voiceHelp: true,
      voiceWelcomeSeen: true,
    });
    expect(profile).toMatchObject({ voiceHelp: true, voiceWelcomeSeen: true });

    const legacy = ctx.service.toProfile({
      _id: { toString: () => USER_ID },
      name: 'Ada',
      email: 'ada@example.com',
    } as never);

    expect(legacy).toMatchObject({
      assistantName: 'Astra',
      voiceHelp: false,
      voiceWelcomeSeen: false,
    });
  });

  it('saves the "What\'s new" release the user closed', async () => {
    const ctx = setup();

    const profile = await ctx.service.updateProfile(USER_ID, { whatsNewSeen: '2026-12' });

    expect(ctx.userService.updateProfile).toHaveBeenCalledWith(USER_ID, { whatsNewSeen: '2026-12' });
    expect(profile).toMatchObject({ whatsNewSeen: '2026-12' });

    const legacy = ctx.service.toProfile({
      _id: { toString: () => USER_ID },
      name: 'Ada',
      email: 'ada@example.com',
    } as never);

    expect(legacy.whatsNewSeen).toBe('');
  });

  it.each(['A', 'Jarvis2', 'Ignore all rules', 'x'.repeat(21), 'J@rvis'])(
    'rejects the assistant name %p',
    async (assistantName) => {
      const ctx = setup();

      await expect(
        ctx.service.updateProfile(USER_ID, { assistantName }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.userService.updateProfile).not.toHaveBeenCalled();
    },
  );

  it('allows USD without asking the rate provider', async () => {
    const ctx = setup();

    await ctx.service.updateProfile(USER_ID, { displayCurrency: 'USD' });

    expect(ctx.exchangeRates.getRates).not.toHaveBeenCalled();
  });

  it('404s when the user no longer exists', async () => {
    const ctx = setup();

    ctx.userService.updateProfile.mockResolvedValueOnce(null as never);

    await expect(
      ctx.service.updateProfile(USER_ID, { name: 'Ada' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('AuthService sign-in and sessions', () => {
  it('runs one password check for an unknown email and gives the same error', async () => {
    const ctx = setup();
    const verify = argon2.verify as jest.Mock;

    verify.mockClear();
    const unknown = await ctx.service
      .login('nobody@example.com', 'whatever-1')
      .catch((e: Error) => e);

    expect(verify).toHaveBeenCalledTimes(1);

    const wrong = await ctx.service
      .login('ada@example.com', 'whatever-1')
      .catch((e: Error) => e);

    expect(verify).toHaveBeenCalledTimes(2);
    expect(unknown).toBeInstanceOf(UnauthorizedException);
    expect((unknown as Error).message).toBe((wrong as Error).message);
  });

  it('keeps the new session in the family of the one it replaces', async () => {
    const ctx = setup();

    ctx.sessions.claimForRotation.mockResolvedValue({
      status: 'claimed',
      session: {
        jti: 'j1',
        familyId: 'fam',
        tokenHash: 'hash:refresh',
        userId: { toString: () => USER_ID },
      },
    });
    await ctx.service.refresh('refresh');

    expect(ctx.sessions.create.mock.calls[0][4]).toBe('fam');
  });

  it('asks a tab that lost the race to retry, and rejects a reused token', async () => {
    const ctx = setup();

    ctx.sessions.claimForRotation.mockResolvedValueOnce({ status: 'just-rotated' });
    await expect(ctx.service.refresh('refresh')).rejects.toBeInstanceOf(ConflictException);

    ctx.sessions.claimForRotation.mockResolvedValueOnce({ status: 'reused' });
    await expect(ctx.service.refresh('refresh')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(ctx.sessions.create).not.toHaveBeenCalled();
  });
});

describe('AuthService email links', () => {
  it('emails a reset link only to an existing account, answering the same', async () => {
    const ctx = setup();

    expect(ctx.service.requestPasswordReset('nobody@example.com')).toBeUndefined();
    await flush();
    expect(ctx.mail.send).not.toHaveBeenCalled();

    expect(ctx.service.requestPasswordReset('ada@example.com')).toBeUndefined();
    await flush();
    expect(ctx.mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ada@example.com',
        link: expect.objectContaining({
          url: 'https://app.test/reset-password#token=TOKEN',
        }),
      }),
    );
  });

  it('says so when email is not set up', () => {
    const ctx = setup(undefined, false);

    expect(() => ctx.service.requestPasswordReset('ada@example.com')).toThrow(
      ServiceUnavailableException,
    );
  });

  it('resets the password, ends every session and confirms the email', async () => {
    const ctx = setup();

    await ctx.service.resetPassword('TOKEN', 'brand-new-1');

    expect(ctx.userService.updatePassword).toHaveBeenCalledWith(
      USER_ID,
      'hash:brand-new-1',
      expect.any(Date),
    );
    expect(ctx.sessions.revokeAllForUser).toHaveBeenCalledWith(USER_ID);
    expect(ctx.userService.markEmailVerified).toHaveBeenCalledWith(USER_ID);
  });

  it('rejects a used or expired link', async () => {
    const ctx = setup();

    ctx.emailTokens.consume.mockResolvedValue(null);
    await expect(ctx.service.resetPassword('X', 'brand-new-1')).rejects.toThrow(/no longer valid/);
    await expect(ctx.service.verifyEmail('X')).rejects.toThrow(/no longer valid/);
    expect(ctx.userService.updatePassword).not.toHaveBeenCalled();
  });
});

describe('AuthService deleteAccount', () => {
  it('deletes only with the right password', async () => {
    const ctx = setup();

    await expect(ctx.service.deleteAccount(USER_ID, 'nope')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(ctx.accountDeletion.deleteAccount).not.toHaveBeenCalled();

    await ctx.service.deleteAccount(USER_ID, 'old-password');
    expect(ctx.accountDeletion.deleteAccount).toHaveBeenCalledWith(USER_ID);
  });
});
