import { HttpException, HttpStatus } from '@nestjs/common';

import type { CacheService } from '../../infrastructure/cache';

import { AI_LIMITS, aiRateLimitKey } from './ai.constants';

/**
 * The per-user AI limit shared by every Gemini call a user triggers (Copilot
 * messages, research briefs): a Redis fixed window. Redis down = allowed
 * (Gemini still enforces its own quota).
 */
export async function enforceAiRateLimit(
  cacheService: Pick<CacheService, 'increment'>,
  userId: string,
): Promise<void> {
  const windowMs = AI_LIMITS.RATE_LIMIT_WINDOW_SECONDS * 1000;
  const windowStart = Math.floor(Date.now() / windowMs);
  const count = await cacheService.increment(
    aiRateLimitKey(userId, windowStart),
    AI_LIMITS.RATE_LIMIT_WINDOW_SECONDS,
  );

  if (count !== null && count > AI_LIMITS.RATE_LIMIT_MESSAGES) {
    throw new HttpException(
      `You can send up to ${AI_LIMITS.RATE_LIMIT_MESSAGES} AI requests per minute. Please wait a moment.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
