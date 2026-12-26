import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import {
  SYMBOL_PATTERN,
  TRANSACTIONS_PAGINATION,
  TransactionType,
} from '../portfolio.constants';

export class ListTransactionsQueryDto {
  @ApiPropertyOptional({ default: TRANSACTIONS_PAGINATION.DEFAULT_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = TRANSACTIONS_PAGINATION.DEFAULT_PAGE;

  @ApiPropertyOptional({
    default: TRANSACTIONS_PAGINATION.DEFAULT_LIMIT,
    minimum: 1,
    maximum: TRANSACTIONS_PAGINATION.MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TRANSACTIONS_PAGINATION.MAX_LIMIT)
  limit: number = TRANSACTIONS_PAGINATION.DEFAULT_LIMIT;

  @ApiPropertyOptional({ example: 'AAPL' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MaxLength(20)
  @Matches(SYMBOL_PATTERN, { message: 'Symbol contains invalid characters' })
  symbol?: string;

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiPropertyOptional({ description: 'Executed on/after (ISO 8601)' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: 'Executed on/before (ISO 8601)' })
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}
