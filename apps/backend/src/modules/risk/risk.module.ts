import { Module } from '@nestjs/common';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { PortfolioModule } from '../portfolio';
import { ResearchModule } from '../research';
import { UserModule } from '../users';

import { RiskController } from './risk.controller';
import { RiskService } from './risk.service';

@Module({
  imports: [AuthModule, UserModule, PortfolioModule, ResearchModule],
  controllers: [RiskController],
  providers: [RiskService, JwtAuthGuard],
  exports: [RiskService],
})
export class RiskModule {}
