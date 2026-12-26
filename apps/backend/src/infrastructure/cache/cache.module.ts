import { Global, Logger, Module } from '@nestjs/common';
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
        const client = new Redis(env.REDIS_URL, {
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
export class CacheModule {}