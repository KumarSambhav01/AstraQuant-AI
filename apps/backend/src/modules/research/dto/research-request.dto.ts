import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

import {
  RESEARCH_LIMITS,
  RESEARCH_QUERY_PATTERN,
  RESEARCH_SYMBOL_PATTERN,
} from '../research.constants';

export class ResearchSymbolParamsDto {
  @ApiProperty({ example: 'AAPL', description: 'Stock ticker symbol' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(RESEARCH_SYMBOL_PATTERN, {
    message: 'Symbol contains invalid characters',
  })
  symbol!: string;
}

export class SymbolSearchQueryDto {
  @ApiProperty({
    example: 'apple',
    description: 'Company name or ticker (1–50 characters)',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Enter a company name or symbol' })
  @MaxLength(RESEARCH_LIMITS.SEARCH_QUERY_MAX_LENGTH)
  @Matches(RESEARCH_QUERY_PATTERN, {
    message: "Search can contain letters, numbers, spaces and . & ' -",
  })
  q!: string;
}
