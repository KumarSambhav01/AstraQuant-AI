import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import { CacheService } from '../../../infrastructure/cache';

export type AuthRateLimitAction = 'login' | 'register' | 'refresh';

/** Per client IP, fixed Redis windows. */
export const AUTH_RATE_LIMITS: Record<
  AuthRateLimitAction,
  { limit: number; windowSeconds: number; message: string }
> = {
  login: {
    limit: 10,
    windowSeconds: 60,
    message: 'Too many sign-in attempts. Please wait a minute and try again.',
  },
  register: {
    limit: 10,
    windowSeconds: 60 * 60,
    message: 'Too many accounts created from this network. Please try again later.',
  },
  refresh: {
    limit: 30,
    windowSeconds: 60,
    message: 'Too many session refreshes. Please wait a minute and try again.',
  },
};

const AUTH_RATE_LIMIT_ACTION = 'authRateLimitAction';

export const authRateLimitKey = (
  action: AuthRateLimitAction,
  ip: string,
  windowStart: number,
): string => `auth:rate:${action}:${ip}:${windowStart}`;

/**
 * Limits an unauthenticated auth route per client IP (the proxy's
 * X-Forwarded-For, since main.ts trusts one proxy hop). Uses the same Redis
 * counter as the AI limit; Redis down = allowed.
 */
@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cacheService: CacheService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const action = this.reflector.get<AuthRateLimitAction | undefined>(
      AUTH_RATE_LIMIT_ACTION,
      context.getHandler(),
    );

    if (!action) return true;

    const { limit, windowSeconds, message } = AUTH_RATE_LIMITS[action];
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const ip = request.ip ?? request.socket?.remoteAddress ?? 'unknown';
    const windowMs = windowSeconds * 1000;
    const windowStart = Math.floor(Date.now() / windowMs);
    const count = await this.cacheService.increment(
      authRateLimitKey(action, ip, windowStart),
      windowSeconds,
    );

    if (count !== null && count > limit) {
      const retryAfter = Math.max(1, Math.ceil(((windowStart + 1) * windowMs - Date.now()) / 1000));

      http.getResponse<Response>().setHeader('Retry-After', String(retryAfter));
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }
}

/** Applies the per-IP limit for `action` to a route. */
export const AuthRateLimit = (action: AuthRateLimitAction) =>
  applyDecorators(SetMetadata(AUTH_RATE_LIMIT_ACTION, action), UseGuards(AuthRateLimitGuard));
