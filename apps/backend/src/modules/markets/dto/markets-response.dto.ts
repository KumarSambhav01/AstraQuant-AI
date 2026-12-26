import { ApiProperty } from '@nestjs/swagger';

import { EarningsReason } from '../markets.constants';

export class MarketStatusResponse {
  @ApiProperty({ example: 'US' })
  exchange!: string;

  @ApiProperty({ example: true })
  isOpen!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'regular',
    description: 'pre-market, regular, post-market, or null when closed',
  })
  session!: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  holiday!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'America/New_York' })
  timezone!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-12-26T15:30:00.000Z',
  })
  asOf!: string | null;

  @ApiProperty({
    description: 'Last known status served after a provider failure',
  })
  stale!: boolean;
}

export class InstrumentQuoteResponse {
  @ApiProperty({ example: 'SPY' })
  symbol!: string;

  @ApiProperty({ example: 'SPDR S&P 500 ETF Trust' })
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'S&P 500',
    description: 'Index the ETF tracks (ETFs only)',
  })
  tracks!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 612.4 })
  price!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 3.1 })
  change!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 0.51 })
  changePercent!: number | null;

  @ApiProperty({
    example: 'USD',
    description: 'Currency of price and change (index levels: the index currency)',
  })
  currency!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-12-26T21:00:00.000Z',
    description: 'Quote time from the provider',
  })
  asOf!: string | null;

  @ApiProperty({
    description: 'Last known quote served after a provider failure',
  })
  stale!: boolean;
}

export class MarketMoversResponse {
  @ApiProperty({
    example: 'Among 20 large US companies',
    description: 'Movers are computed only within this fixed list',
  })
  universeLabel!: string;

  @ApiProperty({ type: [String] })
  universe!: string[];

  @ApiProperty({
    type: [InstrumentQuoteResponse],
    description: 'Up to 5 with the largest positive % change',
  })
  gainers!: InstrumentQuoteResponse[];

  @ApiProperty({
    type: [InstrumentQuoteResponse],
    description: 'Up to 5 with the largest negative % change',
  })
  losers!: InstrumentQuoteResponse[];

  @ApiProperty({
    type: [String],
    description: 'Symbols with no quote this time',
  })
  unavailableSymbols!: string[];
}

export class MarketOverviewResponse {
  @ApiProperty({
    type: MarketStatusResponse,
    nullable: true,
    description: 'null when the status could not be loaded',
  })
  status!: MarketStatusResponse | null;

  @ApiProperty({
    type: [InstrumentQuoteResponse],
    description: 'SPY, QQQ, DIA and IWM. These are ETFs, not indices.',
  })
  etfs!: InstrumentQuoteResponse[];

  @ApiProperty({
    type: [InstrumentQuoteResponse],
    description: 'Indian indices NIFTY 50 (^NSEI) and SENSEX (^BSESN), in points',
  })
  indices!: InstrumentQuoteResponse[];

  @ApiProperty({ type: MarketMoversResponse })
  movers!: MarketMoversResponse;

  @ApiProperty({ description: 'true if any part is last-known data' })
  stale!: boolean;
}

export class EarningsEventResponse {
  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Apple' })
  name!: string | null;

  @ApiProperty({ example: '2027-01-27' })
  date!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'amc',
    description:
      'bmo (before open), amc (after close), dmh (during hours) or null',
  })
  hour!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 1 })
  quarter!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2027 })
  year!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2.96 })
  epsEstimate!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 159589200612 })
  revenueEstimate!: number | null;

  @ApiProperty({
    enum: EarningsReason,
    isArray: true,
    description: 'Why the company is listed',
  })
  reasons!: EarningsReason[];
}

export class EarningsCalendarResponse {
  @ApiProperty({ example: '2026-12-26' })
  from!: string;

  @ApiProperty({ example: '2027-01-08' })
  to!: string;

  @ApiProperty({
    type: [EarningsEventResponse],
    description: 'By date, then symbol',
  })
  items!: EarningsEventResponse[];

  @ApiProperty({
    description: 'Companies checked (large caps + your holdings and watchlist)',
  })
  symbolsTracked!: number;

  @ApiProperty()
  stale!: boolean;

  @ApiProperty({ example: '2026-12-26T09:00:00.000Z' })
  fetchedAt!: string;
}
