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
jest.mock('../currency/exchange-rates.service', () => ({
  ExchangeRatesService: class {},
}));

import { BadRequestException, NotFoundException } from '@nestjs/common';

import { AuthService } from './auth.service';

const USER_ID = '6765a1f0c2b1a2d3e4f50617';

function setup(passwordHash = 'hash:old-password') {
  const user = {
    _id: { toString: () => USER_ID },
    name: 'Ada',
    email: 'ada@example.com',
    isActive: true,
    emailVerified: false,
    passwordHash,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
  const userService = {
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
    signAsync: jest.fn((payload: object) =>
      Promise.resolve(`token:${JSON.stringify(payload)}`),
    ),
  };
  const sessions = {
    create: jest.fn().mockResolvedValue(undefined),
    revokeAllForUser: jest.fn().mockResolvedValue(undefined),
  };

  return {
    userService,
    sessions,
    exchangeRates,
    service: new AuthService(
      userService as never,
      jwtService as never,
      sessions as never,
      exchangeRates as never,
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
