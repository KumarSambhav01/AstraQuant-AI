import { ApiProperty } from '@nestjs/swagger';

import { ConcentrationLevel } from '../risk.constants';

/** Money, percents and beta are decimal strings (USD, percents are 0–100). */

export class LargestHoldingResponse {
  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ example: '12500.00' })
  marketValue!: string;

  @ApiProperty({ example: '41.67', description: 'Percent of priced value' })
  percent!: string;

  @ApiProperty({
    example: '-10.00',
    description: 'Scenario: this holding alone moves by this percent',
  })
  dropPercent!: string;

  @ApiProperty({
    example: '-4.17',
    description: 'Resulting move of the priced portfolio (weight × dropPercent)',
  })
  portfolioChangePercent!: string;
}

export class ConcentrationResponse {
  @ApiProperty({
    example: 2850,
    description:
      'Herfindahl-Hirschman index: sum of squared weights in %, 0–10,000',
  })
  hhi!: number;

  @ApiProperty({
    enum: ConcentrationLevel,
    description: '< 1,500 low, 1,500–2,500 medium, > 2,500 high',
  })
  level!: ConcentrationLevel;

  @ApiProperty({
    example: '3.5',
    description: '10,000 / HHI: how many equal-sized holdings it behaves like',
  })
  effectiveHoldings!: string;
}

export class IndustryExposureResponse {
  @ApiProperty({ example: 'Technology' })
  industry!: string;

  @ApiProperty({ example: '18000.00' })
  marketValue!: string;

  @ApiProperty({ example: '60.00' })
  percent!: string;

  @ApiProperty({ type: [String], example: ['AAPL', 'MSFT'] })
  symbols!: string[];
}

export class PortfolioBetaResponse {
  @ApiProperty({
    example: '1.18',
    description: 'Value-weighted beta of holdings that have one',
  })
  value!: string;

  @ApiProperty({ example: '27000.00', description: 'Value with a known beta' })
  coveredValue!: string;

  @ApiProperty({ example: '90.00', description: 'Percent of priced value' })
  coveragePercent!: string;
}

export class MarketDropResponse {
  @ApiProperty({ example: '-10.00' })
  marketChangePercent!: string;

  @ApiProperty({
    example: '-11.80',
    description: 'Estimate: beta × market move',
  })
  estimatedChangePercent!: string;

  @ApiProperty({
    example: '-3186.00',
    description: 'Estimate for the covered value only',
  })
  estimatedChangeValue!: string;

  @ApiProperty({ example: '27000.00' })
  coveredValue!: string;

  @ApiProperty({ example: '90.00' })
  coveragePercent!: string;
}

export class RiskCoverageResponse {
  @ApiProperty({ example: 4 })
  holdingsCount!: number;

  @ApiProperty({ example: 3, description: 'Holdings with a live price' })
  pricedCount!: number;

  @ApiProperty({ type: [String], description: 'No live price: excluded' })
  unpricedSymbols!: string[];

  @ApiProperty({
    type: [String],
    description: 'No beta: excluded from beta and the market-drop estimate',
  })
  missingBetaSymbols!: string[];

  @ApiProperty({
    type: [String],
    description: 'No industry: grouped as Unclassified',
  })
  missingIndustrySymbols!: string[];
}

export class PortfolioRiskResponse {
  @ApiProperty({
    example: 'USD',
    description: 'Every holding is converted to USD before weights are computed',
  })
  currency!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Set when non-USD holdings were converted (currency gains not included)',
  })
  currencyNote!: string | null;

  @ApiProperty({
    type: [String],
    description: 'Holdings left out because no exchange rate was available',
  })
  unconvertedSymbols!: string[];

  @ApiProperty({ example: '30000.00', description: 'USD value of priced holdings' })
  pricedValue!: string;

  @ApiProperty({ type: LargestHoldingResponse, nullable: true })
  largestHolding!: LargestHoldingResponse | null;

  @ApiProperty({ type: ConcentrationResponse, nullable: true })
  concentration!: ConcentrationResponse | null;

  @ApiProperty({ type: [IndustryExposureResponse] })
  industries!: IndustryExposureResponse[];

  @ApiProperty({ type: PortfolioBetaResponse, nullable: true })
  beta!: PortfolioBetaResponse | null;

  @ApiProperty({ type: MarketDropResponse, nullable: true })
  marketDrop!: MarketDropResponse | null;

  @ApiProperty({ type: RiskCoverageResponse })
  coverage!: RiskCoverageResponse;

  @ApiProperty({
    description: 'Some company data came from an older cached copy',
  })
  stale!: boolean;

  @ApiProperty({ example: '2026-12-26T10:00:00.000Z' })
  asOf!: string;
}
