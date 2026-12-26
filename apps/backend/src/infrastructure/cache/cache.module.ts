import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import Redis from 'ioredis';

import { env } from '@astraquant/shared-config';

import { REDIS_CLIENT } from './cache.constants';
import { CacheService } from './cache.service';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: () => {
        const logger = new Logger('Redis');
        // rediss:// (Upstash and other hosted Redis) = TLS; ioredis reads it
        // from the URL, the explicit option keeps it on with any parser.
        const tls = env.REDIS_URL.startsWith('rediss://') ? {} : undefined;
        const client = new Redis(env.REDIS_URL, {
          ...(tls ? { tls } : {}),
          maxRetriesPerRequest: 1,
          enableReadyCheck: true,
          // A down or hung Redis must not stall requests: CacheService treats failures as misses.
          connectTimeout: 5_000,
          commandTimeout: 1_000,
          // Keeps reconnecting in the background (ioredis default backoff, capped at 5 s).
          retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
        });
        let down = false;

        // Without an 'error' listener ioredis reports every failed reconnect as unhandled.
        client.on('error', (error: Error) => {
          if (!down) {
            down = true;
            logger.warn(`Redis unavailable, cache disabled until it returns: ${error.message}`);
          }
        });
        client.on('ready', () => {
          if (down) logger.log('Redis reconnected');
          down = false;
        });

        return client;
      },
    },
    CacheService,
  ],
  exports: [CacheService],
})
export class CacheModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  /** Clean shutdown (SIGTERM on redeploy): finish pending commands, then close. */
  async onApplicationShutdown(): Promise<void> {
    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }
}