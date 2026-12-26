import { Module } from '@nestjs/common';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { UserModule } from '../users';

import { CurrencyController } from './currency.controller';
import { ExchangeRatesModule } from './exchange-rates.module';

@Module({
  imports: [AuthModule, UserModule, ExchangeRatesModule],
  controllers: [CurrencyController],
  providers: [JwtAuthGuard],
})
export class CurrencyModule {}
