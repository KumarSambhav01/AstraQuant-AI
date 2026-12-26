import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AiInfrastructureModule } from '../../infrastructure/ai';
import { AuthModule } from '../auth';
import { DocumentsModule } from '../documents';
import { JwtAuthGuard } from '../auth/guards';
import { MarketDataModule } from '../market-data';
import { NewsModule } from '../news';
import { PortfolioModule } from '../portfolio';
import { ResearchModule } from '../research';
import { RiskModule } from '../risk';
import { UserModule } from '../users';
import { WatchlistsModule } from '../watchlists';

import { AiToolsService } from './ai-tools.service';
import { AiController } from './ai.controller';
import { AiExplainController } from './ai-explain.controller';
import { AiService } from './ai.service';
import {
  AiConversation,
  AiConversationSchema,
} from './schemas/ai-conversation.schema';

@Module({
  imports: [
    AuthModule,
    UserModule,
    AiInfrastructureModule,
    MarketDataModule,
    PortfolioModule,
    WatchlistsModule,
    NewsModule,
    DocumentsModule,
    ResearchModule,
    RiskModule,
    MongooseModule.forFeature([
      { name: AiConversation.name, schema: AiConversationSchema },
    ]),
  ],
  controllers: [AiController, AiExplainController],
  providers: [AiService, AiToolsService, JwtAuthGuard],
})
export class AiModule {}
