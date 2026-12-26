import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

import { AlertDirection, AlertStatus } from '../alerts.constants';

export class AlertResponse {
  @ApiProperty({ example: '665f1c2e9b1e8a0012345678' })
  id!: string;

  @ApiProperty({ example: 'AAPL' })
  symbol!: string;

  @ApiProperty({ enum: AlertDirection })
  direction!: AlertDirection;

  @ApiProperty({ example: '200', description: 'Decimal string in `currency`' })
  targetPrice!: string;

  @ApiProperty({
    example: 'USD',
    description: "The stock's own currency (targetPrice, triggeredPrice)",
  })
  currency!: string;

  @ApiProperty({ enum: AlertStatus })
  status!: AlertStatus;

  @ApiProperty({ type: String, nullable: true })
  triggeredAt!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '201.35',
    description: 'Price that fired the alert',
  })
  triggeredPrice!: string | null;

  @ApiProperty({ type: String, nullable: true })
  lastCheckedAt!: string | null;

  @ApiProperty({ example: '2026-12-26T10:00:00.000Z' })
  createdAt!: string;
}

export class AlertsListResponse {
  @ApiProperty({ type: [AlertResponse] })
  items!: AlertResponse[];

  @ApiProperty({ example: 3, description: 'Active alerts of this user' })
  activeCount!: number;

  @ApiProperty({ example: 20 })
  maxActive!: number;

  @ApiProperty({ example: 5, description: 'Minutes between scheduled checks' })
  checkIntervalMinutes!: number;
}

export class ListAlertsQueryDto {
  @ApiPropertyOptional({ enum: AlertStatus })
  @IsOptional()
  @IsEnum(AlertStatus)
  status?: AlertStatus;
}
