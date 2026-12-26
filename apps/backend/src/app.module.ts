import { Module } from '@nestjs/common';

import { LoggerModule } from './common/logger';
import { DatabaseModule } from './infrastructure/database';
import { HealthModule } from './modules/health';
import { AuthModule } from './modules/auth';
import { UserModule } from './modules/users';
import { MarketDataModule } from './modules/market-data';
import { CacheModule } from './infrastructure/cache';
import { StocksModule } from './modules/stocks';
import { WatchlistsModule } from './modules/watchlists';
import { PortfolioModule } from './modules/portfolio';
import { NewsModule } from './modules/news';
import { AiModule } from './modules/ai';
import { DocumentsModule } from './modules/documents';
import { MarketsModule } from './modules/markets';
import { ResearchModule } from './modules/research';
import { RiskModule } from './modules/risk';

@Module({
  imports: [
    LoggerModule,
    DatabaseModule,
    CacheModule,
    HealthModule,
    UserModule,
    AuthModule,
    MarketDataModule,
    StocksModule,
    WatchlistsModule,
    PortfolioModule,
    NewsModule,
    AiModule,
    DocumentsModule,
    MarketsModule,
    ResearchModule,
    RiskModule,
  ],
})
export class AppModule {}
