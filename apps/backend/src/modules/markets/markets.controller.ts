import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import {
  EarningsCalendarResponse,
  MarketOverviewResponse,
} from './dto/markets-response.dto';
import { MarketsService } from './markets.service';

@ApiTags('Markets')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@UseGuards(JwtAuthGuard)
@Controller('markets')
export class MarketsController {
  constructor(private readonly marketsService: MarketsService) {}

  @Get('overview')
  @ApiOperation({
    summary:
      'US market status, SPY/QQQ/DIA/IWM (ETFs, not indices) and movers among 20 large US companies',
    description:
      'Built from shared cache entries. Missing quotes are null; when the provider rate-limits, the last known data is returned with stale: true.',
  })
  @ApiOkResponse({ type: MarketOverviewResponse })
  async getOverview(): Promise<MarketOverviewResponse> {
    return this.marketsService.getOverview();
  }

  @Get('earnings')
  @ApiOperation({
    summary:
      'Earnings in the next 14 days for 20 large US companies plus your holdings and watchlist',
  })
  @ApiOkResponse({ type: EarningsCalendarResponse })
  @ApiTooManyRequestsResponse({
    description: 'Provider rate limit reached and no cached calendar exists',
  })
  @ApiBadGatewayResponse({ description: 'Earnings provider unavailable' })
  async getEarnings(
    @CurrentUser() user: UserDocument,
  ): Promise<EarningsCalendarResponse> {
    return this.marketsService.getEarnings(user._id.toString());
  }
}
