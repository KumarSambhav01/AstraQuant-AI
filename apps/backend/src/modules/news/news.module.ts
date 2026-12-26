import { Module } from '@nestjs/common';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { MarketDataModule } from '../market-data';
import { PortfolioModule } from '../portfolio';
import { UserModule } from '../users';
import { WatchlistsModule } from '../watchlists';

import { NewsController } from './news.controller';
import { NewsService } from './news.service';

@Module({
  imports: [
    AuthModule,
    UserModule,
    MarketDataModule,
    WatchlistsModule,
    PortfolioModule,
  ],
  controllers: [NewsController],
  providers: [NewsService, JwtAuthGuard],
  exports: [NewsService],
})
export class NewsModule {}
