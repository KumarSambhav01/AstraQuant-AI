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
import { timingSafeEqual } from 'crypto';
import type { Request, Response } from 'express';
import { isIP } from 'net';

import { env } from '@astraquant/shared-config';

import { CacheService } from '../../../infrastructure/cache';

export type AuthRateLimitAction = 'login' | 'register' | 'refresh' | 'email';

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
  email: {
    limit: 5,
    windowSeconds: 60 * 60,
    message: 'Too many email requests. Please try again in an hour.',
  },
  refresh: {
    limit: 30,
    windowSeconds: 60,
    message: 'Too many session refreshes. Please wait a minute and try again.',
  },
};

/**
 * The visitor's IP. Requests through the frontend's /api/auth proxy arrive
 * from the frontend host, which names the visitor in X-Client-IP. That header
 * counts only with the shared AUTH_PROXY_SECRET: anyone could send it.
 */
export function clientIp(request: Request, secret = env.AUTH_PROXY_SECRET): string {
  const direct = request.ip ?? request.socket?.remoteAddress ?? 'unknown';
  const sent = request.headers['x-auth-proxy-secret'];
  const forwarded = request.headers['x-client-ip'];

  if (!secret || typeof sent !== 'string' || typeof forwarded !== 'string') {
    return direct;
  }

  const a = Buffer.from(sent);
  const b = Buffer.from(secret);

  return a.length === b.length && timingSafeEqual(a, b) && isIP(forwarded)
    ? forwarded
    : direct;
}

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
    const ip = clientIp(request);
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
