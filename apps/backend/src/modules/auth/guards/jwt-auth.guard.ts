import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { env } from '@astraquant/shared-config';

import { UserService } from '../../users';
import type { UserDocument } from '../../users';

interface JwtPayload {
  sub: string;
  iat?: number;
}

type AuthenticatedRequest = Request & {
  user: UserDocument;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication required');
    }

    const token = authorization.substring(7).trim();

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const payload =
        await this.jwtService.verifyAsync<JwtPayload>(token, {
          secret: env.JWT_ACCESS_SECRET,
        });

      if (!payload.sub) {
        throw new UnauthorizedException('Invalid access token');
      }

      const user = await this.userService.findById(payload.sub);

      if (!user || !user.isActive) {
        throw new UnauthorizedException('Invalid access token');
      }

      // Signed out everywhere by a password change (iat is in seconds).
      if (
        user.passwordChangedAt &&
        typeof payload.iat === 'number' &&
        payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)
      ) {
        throw new UnauthorizedException('Session ended by a password change');
      }

      request.user = user;

      return true;
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired access token',
      );
    }
  }
}