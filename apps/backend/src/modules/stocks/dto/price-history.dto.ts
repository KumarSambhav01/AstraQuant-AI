import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

import {
  PRICE_HISTORY_RANGES,
  type PriceHistoryRange,
} from '../../market-data/providers/market-data-provider';

export class PriceHistoryQueryDto {
  @ApiPropertyOptional({ enum: PRICE_HISTORY_RANGES, default: '6M' })
  @IsOptional()
  @IsIn(PRICE_HISTORY_RANGES, {
    message: `range must be one of ${PRICE_HISTORY_RANGES.join(', ')}`,
  })
  range?: PriceHistoryRange;
}

export class PriceHistoryPointResponse {
  @ApiProperty({ example: 1798083900, description: 'Unix seconds' })
  time!: number;

  @ApiProperty({ example: 1228.8, description: 'Close in `currency`' })
  close!: number;
}

export class PriceHistoryResponse {
  @ApiProperty({ example: 'RELIANCE.NS' })
  symbol!: string;

  @ApiProperty({ example: 'INR' })
  currency!: string;

  @ApiProperty({ enum: PRICE_HISTORY_RANGES, example: '6M' })
  range!: PriceHistoryRange;

  @ApiProperty({ example: '1d', description: '1d, or 1wk for 5Y' })
  interval!: string;

  @ApiProperty({ type: [PriceHistoryPointResponse] })
  points!: PriceHistoryPointResponse[];

  @ApiProperty({ description: 'Last saved history served after a provider failure' })
  stale!: boolean;

  @ApiProperty({ example: '2026-12-26T10:00:00.000Z' })
  fetchedAt!: string;
}
