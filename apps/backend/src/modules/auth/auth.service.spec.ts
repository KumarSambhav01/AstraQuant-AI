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
    updateName: jest.fn((_id: string, name: string) =>
      Promise.resolve({ ...user, name }),
    ),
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
    service: new AuthService(
      userService as never,
      jwtService as never,
      sessions as never,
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

    const profile = await ctx.service.updateProfile(USER_ID, '  Ada L  ');

    expect(ctx.userService.updateName).toHaveBeenCalledWith(USER_ID, 'Ada L');
    expect(profile).toMatchObject({ name: 'Ada L', email: 'ada@example.com' });
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('404s when the user no longer exists', async () => {
    const ctx = setup();

    ctx.userService.updateName.mockResolvedValueOnce(null as never);

    await expect(
      ctx.service.updateProfile(USER_ID, 'Ada'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
