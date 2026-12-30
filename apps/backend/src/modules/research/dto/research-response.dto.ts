import { ApiProperty } from '@nestjs/swagger';

import type { StockExchange } from '../../market-data/market-symbols';
import { ReportPart } from '../research.constants';

export class SymbolSearchResultResponse {
  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ example: 'Apple Inc.' })
  name!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Common Stock' })
  type!: string | null;

  @ApiProperty({ enum: ['US', 'NSE', 'BSE'], example: 'US' })
  exchange!: StockExchange;

  @ApiProperty({ example: 'USD', description: 'Currency the listing trades in' })
  currency!: string;
}

export class SymbolSearchResponse {
  @ApiProperty({ example: 'apple' })
  query!: string;

  @ApiProperty({
    type: [SymbolSearchResultResponse],
    description: 'US and NSE/BSE listings merged',
  })
  results!: SymbolSearchResultResponse[];

  @ApiProperty()
  stale!: boolean;

  @ApiProperty({
    type: [String],
    example: [],
    description: 'Markets whose search failed: "US" and/or "IN"',
  })
  unavailableMarkets!: string[];
}

export class IndianCompanyReturns {
  @ApiProperty({ type: Number, nullable: true, example: -2.41 })
  m1!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  m3!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  m6!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  y1!: number | null;
}

export class IndianCompanyResponse {
  @ApiProperty({ example: 'KROSS.NS' })
  symbol!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Kross Limited' })
  name!: string | null;

  @ApiProperty({ enum: ['US', 'NSE', 'BSE'], example: 'NSE' })
  exchange!: StockExchange;

  @ApiProperty({ example: 'INR' })
  currency!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Consumer Cyclical' })
  sector!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Auto Parts' })
  industry!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '2024-09-16' })
  firstTradeDate!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  week52High!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  week52Low!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Shares a day, last 3 months' })
  averageVolume!: number | null;

  @ApiProperty({
    type: IndianCompanyReturns,
    description: 'Percent price change; null when it traded for less time',
  })
  returns!: IndianCompanyReturns;

  @ApiProperty() stale!: boolean;

  @ApiProperty() fetchedAt!: string;
}

export class CompanyProfileResponse {
  @ApiProperty({ example: 'Apple Inc.' })
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'NASDAQ NMS - GLOBAL MARKET',
  })
  exchange!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'US' })
  country!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'USD' })
  currency!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Technology' })
  industry!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1980-12-12' })
  ipo!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Millions, in the profile currency',
  })
  marketCapitalization!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Millions of shares',
  })
  shareOutstanding!: number | null;

  @ApiProperty({ type: String, nullable: true })
  logo!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://www.apple.com/',
  })
  website!: string | null;
}

export class KeyMetricsResponse {
  @ApiProperty({ type: Number, nullable: true, description: 'Millions' })
  marketCapitalization!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  peTTM!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  forwardPE!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  pb!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  psTTM!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  epsTTM!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Percent' })
  dividendYield!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  beta!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  week52High!: number | null;

  @ApiProperty({ type: String, nullable: true })
  week52HighDate!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  week52Low!: number | null;

  @ApiProperty({ type: String, nullable: true })
  week52LowDate!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Percent' })
  revenueGrowthTTMYoy!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Percent' })
  epsGrowthTTMYoy!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Percent' })
  grossMarginTTM!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Percent' })
  netProfitMarginTTM!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Percent' })
  roeTTM!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  currentRatio!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  debtToEquity!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Millions of shares',
  })
  averageVolume10Day!: number | null;
}

export class RecommendationTrendResponse {
  @ApiProperty({ example: '2026-12-01' })
  period!: string;

  @ApiProperty() strongBuy!: number;
  @ApiProperty() buy!: number;
  @ApiProperty() hold!: number;
  @ApiProperty() sell!: number;
  @ApiProperty() strongSell!: number;
}

export class NextEarningsResponse {
  @ApiProperty({ example: '2027-01-27' })
  date!: string;

  @ApiProperty({ type: String, nullable: true, example: 'amc' })
  hour!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  quarter!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  year!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  epsEstimate!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  revenueEstimate!: number | null;
}

export class CompanyReportResponse {
  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ type: CompanyProfileResponse, nullable: true })
  profile!: CompanyProfileResponse | null;

  @ApiProperty({ type: KeyMetricsResponse, nullable: true })
  metrics!: KeyMetricsResponse | null;

  @ApiProperty({
    type: [RecommendationTrendResponse],
    nullable: true,
    description: 'Monthly analyst counts, newest first (max 6)',
  })
  recommendations!: RecommendationTrendResponse[] | null;

  @ApiProperty({ type: [String], nullable: true, example: ['DELL', 'HPQ'] })
  peers!: string[] | null;

  @ApiProperty({
    type: NextEarningsResponse,
    nullable: true,
    description:
      'null when none is scheduled in the next 120 days or unavailable',
  })
  nextEarnings!: NextEarningsResponse | null;

  @ApiProperty({
    enum: ReportPart,
    isArray: true,
    description: 'Parts that failed to load this time (they are null)',
  })
  unavailable!: ReportPart[];

  @ApiProperty({ description: 'true if any part is last-known data' })
  stale!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Oldest fetch time among the loaded parts',
  })
  fetchedAt!: string | null;
}

export class ResearchBriefResponse {
  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ description: 'Markdown' })
  content!: string;

  @ApiProperty({ example: '2026-12-26T09:00:00.000Z' })
  generatedAt!: string;

  @ApiProperty({ description: 'true when served from the 6-hour cache' })
  cached!: boolean;

  @ApiProperty({ description: 'News articles the brief was given' })
  newsCount!: number;

  @ApiProperty({ description: 'false when news could not be loaded' })
  newsAvailable!: boolean;
}
