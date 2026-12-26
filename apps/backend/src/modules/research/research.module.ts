import { Module } from '@nestjs/common';

import { AiInfrastructureModule } from '../../infrastructure/ai';
import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { MarketDataModule } from '../market-data';
import { NewsModule } from '../news';
import { UserModule } from '../users';

import { ResearchBriefService } from './research-brief.service';
import { ResearchController } from './research.controller';
import { ResearchService } from './research.service';

@Module({
  imports: [
    AuthModule,
    UserModule,
    AiInfrastructureModule,
    MarketDataModule,
    NewsModule,
  ],
  controllers: [ResearchController],
  providers: [ResearchService, ResearchBriefService, JwtAuthGuard],
  exports: [ResearchService],
})
export class ResearchModule {}
