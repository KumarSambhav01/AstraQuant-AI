import { Module } from '@nestjs/common';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { MarketDataModule } from '../market-data';
import { PortfolioModule } from '../portfolio';
import { UserModule } from '../users';
import { WatchlistsModule } from '../watchlists';

import { MarketsController } from './markets.controller';
import { MarketsService } from './markets.service';

@Module({
  imports: [
    AuthModule,
    UserModule,
    MarketDataModule,
    PortfolioModule,
    WatchlistsModule,
  ],
  controllers: [MarketsController],
  providers: [MarketsService, JwtAuthGuard],
  exports: [MarketsService],
})
export class MarketsModule {}
