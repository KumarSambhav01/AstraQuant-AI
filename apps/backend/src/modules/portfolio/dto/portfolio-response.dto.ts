import { ApiProperty } from '@nestjs/swagger';

import { TransactionType } from '../portfolio.constants';

/** Swagger/response shapes. All money and quantities are decimal strings. */

export class TransactionResponse {
  @ApiProperty({ example: '6765a1f0c2b1a2d3e4f50617' })
  id!: string;

  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ enum: TransactionType })
  type!: TransactionType;

  @ApiProperty({ example: '10' })
  quantity!: string;

  @ApiProperty({ example: '187.25' })
  price!: string;

  @ApiProperty({ example: '1' })
  fees!: string;

  @ApiProperty({ example: '1872.50', description: 'quantity * price' })
  grossAmount!: string;

  @ApiProperty({
    example: '1873.50',
    description: 'BUY: gross + fees, SELL: gross - fees',
  })
  netAmount!: string;

  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ example: '2026-12-01T14:30:00.000Z' })
  executedAt!: string;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, nullable: true })
  createdAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  updatedAt!: string | null;
}

export class PaginationInfo {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;

  @ApiProperty()
  hasNextPage!: boolean;

  @ApiProperty()
  hasPreviousPage!: boolean;
}

export class PaginatedTransactionsResponse {
  @ApiProperty({ type: [TransactionResponse] })
  items!: TransactionResponse[];

  @ApiProperty({ type: PaginationInfo })
  pagination!: PaginationInfo;
}

export class HoldingResponse {
  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ example: '10' })
  quantity!: string;

  @ApiProperty({ example: '187.35', description: 'Weighted average cost per share, fees included' })
  averageCost!: string;

  @ApiProperty({ example: '1873.50' })
  costBasis!: string;

  @ApiProperty({ type: String, nullable: true, example: '195.10', description: 'null when the quote is unavailable' })
  price!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1951.00' })
  marketValue!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '77.50' })
  unrealizedPnl!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '4.14' })
  unrealizedPnlPercent!: string | null;

  @ApiProperty({ example: '0.00' })
  realizedPnl!: string;

  @ApiProperty({ type: String, nullable: true, example: '62.50', description: 'Percent of the priced portfolio value' })
  allocationPercent!: string | null;
}

export class PortfolioTotalsResponse {
  @ApiProperty({ example: '1873.50', description: 'Cost basis of open positions' })
  investedAmount!: string;

  @ApiProperty({ example: '1951.00', description: 'Market value of priced open positions' })
  currentValue!: string;

  @ApiProperty({ example: '77.50' })
  unrealizedPnl!: string;

  @ApiProperty({ example: '12.00' })
  realizedPnl!: string;

  @ApiProperty({ example: '89.50' })
  totalPnl!: string;

  @ApiProperty({ example: '2500.00', description: 'Lifetime BUY cost incl. fees' })
  capitalDeployed!: string;

  @ApiProperty({ example: '3.58', description: 'totalPnl / capitalDeployed * 100' })
  totalReturnPercent!: string;
}

export class HoldingsResponse {
  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ type: [HoldingResponse] })
  holdings!: HoldingResponse[];

  @ApiProperty({ description: 'false when at least one quote failed' })
  pricesComplete!: boolean;

  @ApiProperty({ type: [String] })
  unpricedSymbols!: string[];

  @ApiProperty({
    type: [String],
    description: 'Priced with the last saved quote because the provider failed',
  })
  stalePriceSymbols!: string[];

  @ApiProperty({ example: '2026-12-26T10:00:00.000Z' })
  asOf!: string;
}

export class PortfolioSummaryResponse extends HoldingsResponse {
  @ApiProperty({ type: PortfolioTotalsResponse })
  totals!: PortfolioTotalsResponse;

  @ApiProperty({ example: 3 })
  holdingsCount!: number;
}
