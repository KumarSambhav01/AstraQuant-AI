import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsQueryDto } from './dto/list-transactions-query.dto';
import {
  HoldingsResponse,
  PaginatedTransactionsResponse,
  PortfolioSummaryResponse,
  TransactionResponse,
} from './dto/portfolio-response.dto';
import { PortfolioService } from './portfolio.service';

@ApiTags('Portfolio')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@UseGuards(JwtAuthGuard)
@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolioService: PortfolioService) {}

  @Get()
  @ApiOperation({
    summary: 'Portfolio summary: totals, holdings with allocation and asOf',
  })
  @ApiOkResponse({ type: PortfolioSummaryResponse })
  async getSummary(
    @CurrentUser() user: UserDocument,
  ): Promise<PortfolioSummaryResponse> {
    return this.portfolioService.getSummary(user._id.toString());
  }

  @Get('holdings')
  @ApiOperation({ summary: 'Open positions valued at current prices' })
  @ApiOkResponse({ type: HoldingsResponse })
  async getHoldings(
    @CurrentUser() user: UserDocument,
  ): Promise<HoldingsResponse> {
    return this.portfolioService.getHoldings(user._id.toString());
  }

  @Post('transactions')
  @ApiOperation({ summary: 'Record a BUY or SELL transaction' })
  @ApiCreatedResponse({ type: TransactionResponse })
  @ApiBadRequestResponse({
    description:
      'Invalid input, unknown symbol, future executedAt, or SELL exceeding holdings at that date',
  })
  @ApiConflictResponse({ description: 'Concurrent update, retry' })
  async createTransaction(
    @CurrentUser() user: UserDocument,
    @Body() body: CreateTransactionDto,
  ): Promise<TransactionResponse> {
    return this.portfolioService.createTransaction(user._id.toString(), body);
  }

  @Get('transactions')
  @ApiOperation({
    summary: 'List transactions, newest first, with filters and pagination',
  })
  @ApiOkResponse({ type: PaginatedTransactionsResponse })
  async listTransactions(
    @CurrentUser() user: UserDocument,
    @Query() query: ListTransactionsQueryDto,
  ): Promise<PaginatedTransactionsResponse> {
    return this.portfolioService.listTransactions(user._id.toString(), query);
  }

  @Get('transactions/:id')
  @ApiOperation({ summary: 'Get one transaction' })
  @ApiParam({ name: 'id', description: 'Transaction id' })
  @ApiOkResponse({ type: TransactionResponse })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  async getTransaction(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<TransactionResponse> {
    return this.portfolioService.getTransaction(user._id.toString(), id);
  }

  @Delete('transactions/:id')
  @ApiOperation({ summary: 'Delete a transaction' })
  @ApiParam({ name: 'id', description: 'Transaction id' })
  @ApiOkResponse({ description: 'Transaction deleted' })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  @ApiConflictResponse({
    description:
      'Deleting this BUY would oversell a later SELL, or concurrent update',
  })
  async deleteTransaction(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<void> {
    return this.portfolioService.deleteTransaction(user._id.toString(), id);
  }
}
