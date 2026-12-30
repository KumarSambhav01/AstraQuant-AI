import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiGatewayTimeoutResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import {
  ResearchSymbolParamsDto,
  SymbolSearchQueryDto,
} from './dto/research-request.dto';
import {
  CompanyReportResponse,
  IndianCompanyResponse,
  ResearchBriefResponse,
  SymbolSearchResponse,
} from './dto/research-response.dto';
import { ResearchBriefService } from './research-brief.service';
import { ResearchService } from './research.service';

@ApiTags('Research')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiBadRequestResponse({ description: 'Invalid symbol or query' })
@ApiTooManyRequestsResponse({
  description: 'Provider rate limit (no cached copy) or AI rate limit',
})
@ApiBadGatewayResponse({ description: 'Data provider unavailable' })
@UseGuards(JwtAuthGuard)
@Controller('research')
export class ResearchController {
  constructor(
    private readonly researchService: ResearchService,
    private readonly briefService: ResearchBriefService,
  ) {}

  @Get('search')
  @ApiOperation({
    summary: 'Search US symbols by company name or ticker (cached 24 h)',
  })
  @ApiOkResponse({ type: SymbolSearchResponse })
  async search(
    @Query() query: SymbolSearchQueryDto,
  ): Promise<SymbolSearchResponse> {
    return this.researchService.search(query.q);
  }

  @Get('india/:symbol')
  @ApiOperation({
    summary:
      'NSE/BSE company: sector, industry, 52-week range, returns, average volume',
    description:
      'Financials, analyst ratings and earnings have no free source for Indian stocks, so they are not included.',
  })
  @ApiParam({ name: 'symbol', example: 'KROSS.NS' })
  @ApiOkResponse({ type: IndianCompanyResponse })
  @ApiNotFoundResponse({ description: 'Unknown symbol' })
  async getIndianCompany(
    @Param() params: ResearchSymbolParamsDto,
  ): Promise<IndianCompanyResponse> {
    return this.researchService.getIndianCompany(params.symbol);
  }

  @Get(':symbol')
  @ApiOperation({
    summary:
      'Company report: profile, key metrics, analyst ratings, peers, next earnings',
    description:
      'Each part is cached and loaded on its own; a missing or failed part is null (failed parts are listed in `unavailable`).',
  })
  @ApiParam({ name: 'symbol', example: 'AAPL' })
  @ApiOkResponse({ type: CompanyReportResponse })
  @ApiNotFoundResponse({ description: 'No company data for this symbol' })
  async getReport(
    @Param() params: ResearchSymbolParamsDto,
  ): Promise<CompanyReportResponse> {
    return this.researchService.getReport(params.symbol);
  }

  @Post(':symbol/brief')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'AI brief from the company report and recent news (cached 6 h)',
    description:
      'Generated only on request. Uses the AI rate limit (shared with Copilot) only when a new brief is generated. Contains no buy/sell advice.',
  })
  @ApiParam({ name: 'symbol', example: 'AAPL' })
  @ApiOkResponse({ type: ResearchBriefResponse })
  @ApiNotFoundResponse({ description: 'No company data for this symbol' })
  @ApiServiceUnavailableResponse({
    description: 'GEMINI_API_KEY not set, or the AI provider is down',
  })
  @ApiGatewayTimeoutResponse({ description: 'The AI took too long' })
  async getBrief(
    @CurrentUser() user: UserDocument,
    @Param() params: ResearchSymbolParamsDto,
  ): Promise<ResearchBriefResponse> {
    return this.briefService.getBrief(user._id.toString(), params.symbol);
  }
}
