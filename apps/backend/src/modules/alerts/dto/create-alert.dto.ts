import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, Matches, MaxLength } from 'class-validator';

import { SYMBOL_PATTERN } from '../../portfolio/portfolio.constants';
import { IsDecimalString } from '../../portfolio/validators/is-decimal-string.validator';
import { ALERT_LIMITS, AlertDirection } from '../alerts.constants';

export class CreateAlertDto {
  @ApiProperty({
    example: 'AAPL',
    description: 'Ticker: US (AAPL), NSE (RELIANCE.NS) or BSE (500325.BO)',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MaxLength(20)
  @Matches(SYMBOL_PATTERN, { message: 'Symbol contains invalid characters' })
  symbol!: string;

  @ApiProperty({
    enum: AlertDirection,
    description: 'Fire when the price is at or above / at or below the target',
  })
  @IsEnum(AlertDirection)
  direction!: AlertDirection;

  @ApiProperty({
    example: '200.00',
    description: `Positive decimal string, at most ${ALERT_LIMITS.TARGET_PRICE_DECIMALS} decimals, in the stock's own currency (USD for US, INR for NSE/BSE)`,
  })
  @IsDecimalString({ maxDecimals: ALERT_LIMITS.TARGET_PRICE_DECIMALS })
  targetPrice!: string;
}
