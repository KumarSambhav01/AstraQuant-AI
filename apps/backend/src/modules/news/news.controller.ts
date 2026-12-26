import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { CompanyNewsParamsDto } from './dto/company-news-params.dto';
import {
  MarketNewsQueryDto,
  NewsPaginationQueryDto,
} from './dto/news-query.dto';
import { ForYouNewsResponse, NewsFeedResponse } from './dto/news-response.dto';
import { NewsService } from './news.service';

@ApiTags('News')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiBadRequestResponse({ description: 'Invalid query or symbol' })
@ApiBadGatewayResponse({ description: 'News provider unavailable' })
@UseGuards(JwtAuthGuard)
@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  @Get()
  @ApiOperation({
    summary: 'Market news by category, newest first (cached 10 min)',
  })
  @ApiOkResponse({ type: NewsFeedResponse })
  async getMarketNews(
    @Query() query: MarketNewsQueryDto,
  ): Promise<NewsFeedResponse> {
    return this.newsService.getMarketNews(query.category, query);
  }

  @Get('for-you')
  @ApiOperation({
    summary:
      'Company news for your holdings and watchlist (max 10 symbols), deduped, newest first',
  })
  @ApiOkResponse({ type: ForYouNewsResponse })
  async getForYouNews(
    @CurrentUser() user: UserDocument,
    @Query() query: NewsPaginationQueryDto,
  ): Promise<ForYouNewsResponse> {
    return this.newsService.getForYouNews(user._id.toString(), query);
  }

  @Get('company/:symbol')
  @ApiOperation({
    summary: 'Company news from the last 7 days, newest first (cached 10 min)',
  })
  @ApiParam({
    name: 'symbol',
    example: 'AAPL',
    description: 'Stock ticker symbol',
  })
  @ApiOkResponse({ type: NewsFeedResponse })
  async getCompanyNews(
    @Param() params: CompanyNewsParamsDto,
    @Query() query: NewsPaginationQueryDto,
  ): Promise<NewsFeedResponse> {
    return this.newsService.getCompanyNews(params.symbol, query);
  }
}
