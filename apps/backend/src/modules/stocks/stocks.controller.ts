import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards';
import {
  MarketQuote,
} from '../market-data';

import {
  PriceHistoryQueryDto,
  PriceHistoryResponse,
} from './dto/price-history.dto';
import { StocksService } from './stocks.service';

@ApiTags('Stocks')
@Controller('stocks')
export class StocksController {
  constructor(
    private readonly stocksService: StocksService,
  ) {}

  @Get(':symbol')
  @ApiOperation({
    summary: 'Get the latest quote for a symbol, in its own currency',
    description:
      'US tickers come from Finnhub (USD); NSE (.NS) and BSE (.BO) listings from the Indian provider (INR).',
  })
  @ApiParam({
    name: 'symbol',
    example: 'AAPL',
    description: 'Ticker: AAPL, RELIANCE.NS or 500325.BO',
  })
  async getStock(
    @Param('symbol') symbol: string,
  ): Promise<MarketQuote> {
    return this.stocksService.getStock(symbol);
  }

  @Get(':symbol/history')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Daily closes for an NSE/BSE stock (cached 30 min)',
    description:
      'Weekly closes for 5Y. US stocks use the TradingView chart instead (400).',
  })
  @ApiParam({ name: 'symbol', example: 'RELIANCE.NS' })
  @ApiOkResponse({ type: PriceHistoryResponse })
  @ApiBadRequestResponse({ description: 'Not an NSE/BSE symbol, or bad range' })
  @ApiNotFoundResponse({ description: 'Unknown symbol' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async getHistory(
    @Param('symbol') symbol: string,
    @Query() query: PriceHistoryQueryDto,
  ): Promise<PriceHistoryResponse> {
    return this.stocksService.getHistory(symbol, query.range ?? '6M');
  }
}
