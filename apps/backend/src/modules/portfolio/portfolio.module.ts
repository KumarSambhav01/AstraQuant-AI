import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { ExchangeRatesModule } from '../currency/exchange-rates.module';
import { MarketDataModule } from '../market-data';
import { UserModule } from '../users';

import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';
import {
  PortfolioState,
  PortfolioStateSchema,
} from './schemas/portfolio-state.schema';
import {
  PortfolioTransaction,
  PortfolioTransactionSchema,
} from './schemas/portfolio-transaction.schema';

@Module({
  imports: [
    AuthModule,
    UserModule,
    MarketDataModule,
    ExchangeRatesModule,
    MongooseModule.forFeature([
      { name: PortfolioTransaction.name, schema: PortfolioTransactionSchema },
      { name: PortfolioState.name, schema: PortfolioStateSchema },
    ]),
  ],
  controllers: [PortfolioController],
  providers: [PortfolioService, JwtAuthGuard],
  exports: [PortfolioService],
})
export class PortfolioModule {}
