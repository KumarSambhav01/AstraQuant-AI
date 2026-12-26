import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { MailModule } from '../../infrastructure/mail';
import { VectorModule } from '../../infrastructure/vector';
import { ExchangeRatesModule } from '../currency/exchange-rates.module';
import { UserModule } from '../users';
import { AccountDeletionService } from './account-deletion.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import {
  EmailToken,
  EmailTokenSchema,
  EmailTokenService,
} from './email-tokens';
import {
  RefreshSession,
  RefreshSessionSchema,
  RefreshSessionService,
} from './sessions';

@Module({
  imports: [
    UserModule,
    ExchangeRatesModule,
    MailModule,
    VectorModule,
    JwtModule.register({}),
    MongooseModule.forFeature([
      {
        name: RefreshSession.name,
        schema: RefreshSessionSchema,
      },
      { name: EmailToken.name, schema: EmailTokenSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    RefreshSessionService,
    EmailTokenService,
    AccountDeletionService,
  ],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}