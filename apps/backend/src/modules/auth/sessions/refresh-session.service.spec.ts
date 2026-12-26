import { InMemoryModel } from '../../../../test/support/in-memory-model';
import { RefreshSessionService, ROTATION_GRACE_MS } from './refresh-session.service';

const USER = '6765a1f0c2b1a2d3e4f50617';
const later = () => new Date(Date.now() + 60_000);

const setup = () => {
  const model = new InMemoryModel();

  return { model, service: new RefreshSessionService(model as never) };
};

describe('RefreshSessionService', () => {
  it('lets exactly one of two simultaneous requests exchange a token', async () => {
    const { service } = setup();

    await service.create(USER, 'a', 'h', later());
    const results = await Promise.all([service.claimForRotation('a'), service.claimForRotation('a')]);

    expect(results.map((r) => r.status).sort()).toEqual(['claimed', 'just-rotated']);
  });

  it('treats a token used again later as theft and ends its family only', async () => {
    const { service, model } = setup();

    await service.create(USER, 'a', 'h', later());
    await service.create(USER, 'other', 'h', later());
    await service.claimForRotation('a');
    await service.create(USER, 'b', 'h', later(), 'a');
    model.rows.find((r) => r.jti === 'a')!.rotatedAt = new Date(Date.now() - ROTATION_GRACE_MS - 1);

    expect((await service.claimForRotation('a')).status).toBe('reused');
    expect((await service.claimForRotation('b')).status).toBe('invalid');
    expect((await service.claimForRotation('other')).status).toBe('claimed');
  });

  it('refuses logged-out, expired and unknown tokens', async () => {
    const { service } = setup();

    await service.create(USER, 'out', 'h', later());
    await service.revokeByJti('out');
    await service.create(USER, 'old', 'h', new Date(Date.now() - 1));

    for (const jti of ['out', 'old', 'nope']) {
      expect((await service.claimForRotation(jti)).status).toBe('invalid');
    }
  });

  it.each([
    [[{ name: 'expiresAt_1' }], 1, 1],
    [[], 0, 1],
    [[{ name: 'expiresAt_1', expireAfterSeconds: 0 }], 0, 0],
  ])('replaces the old expiry index with a TTL one (%j)', async (indexes, drops, creates) => {
    const collection = {
      indexes: jest.fn().mockResolvedValue(indexes),
      dropIndex: jest.fn().mockResolvedValue(undefined),
      createIndex: jest.fn().mockResolvedValue('expiresAt_1'),
    };
    const service = new RefreshSessionService({
      createCollection: jest.fn().mockResolvedValue(undefined),
      collection,
    } as never);

    await service.ensureExpiryIndex();

    expect(collection.dropIndex).toHaveBeenCalledTimes(drops);
    expect(collection.createIndex).toHaveBeenCalledTimes(creates);
    if (creates) {
      expect(collection.createIndex).toHaveBeenCalledWith(
        { expiresAt: 1 },
        { name: 'expiresAt_1', expireAfterSeconds: 0 },
      );
    }
  });
});
