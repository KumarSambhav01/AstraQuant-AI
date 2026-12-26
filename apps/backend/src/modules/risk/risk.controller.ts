import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { PortfolioRiskResponse } from './dto/risk-response.dto';
import { RiskService } from './risk.service';

@ApiTags('Portfolio')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@UseGuards(JwtAuthGuard)
@Controller('portfolio')
export class RiskController {
  constructor(private readonly riskService: RiskService) {}

  @Get('risk')
  @ApiOperation({
    summary:
      'Portfolio risk: largest holding, concentration (HHI), industry exposure, value-weighted beta and a beta-based estimate for a 10% market fall',
    description:
      'Holdings without a live price, beta or industry are excluded from that figure and listed in `coverage`. No volatility: there is no price history.',
  })
  @ApiOkResponse({ type: PortfolioRiskResponse })
  async getRisk(
    @CurrentUser() user: UserDocument,
  ): Promise<PortfolioRiskResponse> {
    return this.riskService.getRisk(user._id.toString());
  }
}
