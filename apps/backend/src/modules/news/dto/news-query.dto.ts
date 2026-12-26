import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

import { NEWS_PAGINATION, NewsCategory } from '../news.constants';

export class NewsPaginationQueryDto {
  @ApiPropertyOptional({ default: NEWS_PAGINATION.DEFAULT_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = NEWS_PAGINATION.DEFAULT_PAGE;

  @ApiPropertyOptional({
    default: NEWS_PAGINATION.DEFAULT_LIMIT,
    minimum: 1,
    maximum: NEWS_PAGINATION.MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(NEWS_PAGINATION.MAX_LIMIT)
  limit: number = NEWS_PAGINATION.DEFAULT_LIMIT;
}

export class MarketNewsQueryDto extends NewsPaginationQueryDto {
  @ApiPropertyOptional({ enum: NewsCategory, default: NewsCategory.GENERAL })
  @IsOptional()
  @IsEnum(NewsCategory)
  category: NewsCategory = NewsCategory.GENERAL;
}
