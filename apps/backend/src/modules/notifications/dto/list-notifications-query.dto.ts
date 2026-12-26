import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

import { NOTIFICATIONS_PAGINATION } from '../notifications.constants';

export class ListNotificationsQueryDto {
  @ApiPropertyOptional({
    default: NOTIFICATIONS_PAGINATION.DEFAULT_PAGE,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = NOTIFICATIONS_PAGINATION.DEFAULT_PAGE;

  @ApiPropertyOptional({
    default: NOTIFICATIONS_PAGINATION.DEFAULT_LIMIT,
    minimum: 1,
    maximum: NOTIFICATIONS_PAGINATION.MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(NOTIFICATIONS_PAGINATION.MAX_LIMIT)
  limit: number = NOTIFICATIONS_PAGINATION.DEFAULT_LIMIT;
}
