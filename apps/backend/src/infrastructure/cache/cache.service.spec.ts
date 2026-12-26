import { CacheService } from './cache.service';

/** Redis that is down: every command fails like ioredis does after its timeout. */
const downRedis = () => {
  const fail = jest.fn().mockRejectedValue(new Error('Command timed out'));

  return { get: fail, set: fail, incr: fail, expire: fail, del: fail, ping: fail };
};

describe('CacheService when Redis is down', () => {
  const service = new CacheService(downRedis() as never);

  it('treats reads as cache misses', async () => {
    await expect(service.get('k')).resolves.toBeNull();
  });

  it('ignores writes and deletes instead of failing the request', async () => {
    await expect(service.set('k', { a: 1 }, 60)).resolves.toBeUndefined();
    await expect(service.delete('k')).resolves.toBeUndefined();
  });

  it('returns null from increment so rate limits fail open', async () => {
    await expect(service.increment('k', 60)).resolves.toBeNull();
  });

  it('reports itself unhealthy', async () => {
    await expect(service.ping()).resolves.toBe(false);
  });
});
