import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';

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
import { NotificationsModule } from './modules/notifications';
import { AlertsModule } from './modules/alerts';
import { CurrencyModule } from './modules/currency';

@Module({
  imports: [
    LoggerModule,
    ScheduleModule.forRoot(),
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
    NotificationsModule,
    AlertsModule,
    CurrencyModule,
  ],
})
export class AppModule {}
