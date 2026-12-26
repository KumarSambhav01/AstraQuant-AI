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

  @ApiProperty({
    example: 'USD',
    description: "The stock's own currency (price, fees and amounts)",
  })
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

  @ApiProperty({
    example: 'USD',
    description: 'Currency of averageCost, costBasis, price, marketValue and P/L',
  })
  currency!: string;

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

  @ApiProperty({ type: String, nullable: true, example: '62.50', description: 'Percent of the priced portfolio value in USD' })
  allocationPercent!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1', description: 'Units of `currency` per 1 USD used for the USD figures; null when no rate is available' })
  usdRate!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1873.50', description: 'costBasis in USD at the current rate' })
  costBasisUsd!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1951.00', description: 'marketValue in USD at the current rate' })
  marketValueUsd!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '77.50' })
  unrealizedPnlUsd!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '0.00' })
  realizedPnlUsd!: string | null;
}

export class PortfolioExchangeRatesResponse {
  @ApiProperty({ example: 'USD' })
  base!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { INR: '85.45' },
    description: 'Rates used (units per 1 USD), only for currencies held',
  })
  rates!: Record<string, string>;

  @ApiProperty({ example: '2026-12-26T00:02:31.000Z' })
  updatedAt!: string;

  @ApiProperty()
  stale!: boolean;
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
  @ApiProperty({ example: 'USD', description: 'Currency of totals and of every *Usd field' })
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

  @ApiProperty({
    type: [String],
    description: 'Holdings left out of USD totals because no exchange rate was available',
  })
  unconvertedSymbols!: string[];

  @ApiProperty({
    type: PortfolioExchangeRatesResponse,
    nullable: true,
    description: 'Rates used for non-USD holdings; null when every holding is USD',
  })
  exchangeRates!: PortfolioExchangeRatesResponse | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Set when non-USD holdings were converted: currency gains are not included',
  })
  currencyNote!: string | null;

  @ApiProperty({ example: '2026-12-26T10:00:00.000Z' })
  asOf!: string;
}

export class PortfolioSummaryResponse extends HoldingsResponse {
  @ApiProperty({ type: PortfolioTotalsResponse })
  totals!: PortfolioTotalsResponse;

  @ApiProperty({ example: 3 })
  holdingsCount!: number;
}
