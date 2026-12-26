import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

import { NEWS_SYMBOL_PATTERN } from '../news.constants';

export class CompanyNewsParamsDto {
  @ApiProperty({ example: 'AAPL', description: 'Stock ticker symbol' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(NEWS_SYMBOL_PATTERN, {
    message: 'Symbol contains invalid characters',
  })
  symbol!: string;
}
