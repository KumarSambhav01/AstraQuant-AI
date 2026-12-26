import { Module } from '@nestjs/common';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { MarketDataModule } from '../market-data';
import { UserModule } from '../users';

import { StocksController } from './stocks.controller';
import { StocksService } from './stocks.service';

@Module({
  imports: [AuthModule, UserModule, MarketDataModule],
  controllers: [StocksController],
  providers: [StocksService, JwtAuthGuard],
  exports: [StocksService],
})
export class StocksModule {}
