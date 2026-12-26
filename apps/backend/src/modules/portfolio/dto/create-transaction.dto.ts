import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import {
  PORTFOLIO_PRECISION,
  SYMBOL_PATTERN,
  TransactionType,
} from '../portfolio.constants';
import { IsDecimalString } from '../validators/is-decimal-string.validator';

const normalizeSymbol = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateTransactionDto {
  @ApiProperty({ example: 'AAPL', description: 'Stock ticker symbol' })
  @Transform(normalizeSymbol)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(SYMBOL_PATTERN, {
    message: 'Symbol contains invalid characters',
  })
  symbol!: string;

  @ApiProperty({ enum: TransactionType, example: TransactionType.BUY })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @ApiProperty({
    example: '10',
    description: `Number of shares as a decimal string (max ${PORTFOLIO_PRECISION.QUANTITY_DECIMALS} decimal places)`,
  })
  @IsDecimalString({ maxDecimals: PORTFOLIO_PRECISION.QUANTITY_DECIMALS })
  quantity!: string;

  @ApiProperty({
    example: '187.25',
    description: `Price per share in USD as a decimal string (max ${PORTFOLIO_PRECISION.PRICE_DECIMALS} decimal places)`,
  })
  @IsDecimalString({ maxDecimals: PORTFOLIO_PRECISION.PRICE_DECIMALS })
  price!: string;

  @ApiPropertyOptional({
    example: '1.00',
    default: '0',
    description: `Total fees/commission in USD (max ${PORTFOLIO_PRECISION.FEES_DECIMALS} decimal places)`,
  })
  @IsOptional()
  @IsDecimalString({
    maxDecimals: PORTFOLIO_PRECISION.FEES_DECIMALS,
    allowZero: true,
  })
  fees?: string;

  @ApiPropertyOptional({
    example: '2026-12-01T14:30:00.000Z',
    description: 'When the trade was executed (ISO 8601). Defaults to now; cannot be in the future.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  executedAt?: string;

  @ApiPropertyOptional({ example: 'Long-term position', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
