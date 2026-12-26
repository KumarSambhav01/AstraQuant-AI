import { ApiProperty } from '@nestjs/swagger';

import { NewsCategory } from '../news.constants';

/** One article as returned by Finnhub, cleaned. Nothing here is generated. */
export class NewsArticleResponse {
  @ApiProperty({ example: '7361245' })
  id!: string;

  @ApiProperty({ example: 'Apple unveils new chips' })
  headline!: string;

  @ApiProperty({
    example: 'Apple said on Tuesday…',
    description: 'May be empty',
  })
  summary!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Reuters' })
  source!: string | null;

  @ApiProperty({ example: 'https://www.reuters.com/…' })
  url!: string;

  @ApiProperty({ type: String, nullable: true })
  image!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-12-26T09:30:00.000Z',
  })
  publishedAt!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'AAPL',
    description: 'Set for company news',
  })
  symbol!: string | null;

  @ApiProperty({
    enum: NewsCategory,
    nullable: true,
    description: 'Set for market news',
  })
  category!: NewsCategory | null;
}

export class NewsPaginationInfo {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 87 })
  total!: number;

  @ApiProperty({ example: 5 })
  totalPages!: number;

  @ApiProperty()
  hasNextPage!: boolean;

  @ApiProperty()
  hasPreviousPage!: boolean;
}

export class NewsFeedResponse {
  @ApiProperty({ type: [NewsArticleResponse] })
  items!: NewsArticleResponse[];

  @ApiProperty({ type: NewsPaginationInfo })
  pagination!: NewsPaginationInfo;

  @ApiProperty({
    description: 'true when the provider failed and this is the last saved copy',
  })
  stale!: boolean;
}

export class ForYouNewsResponse extends NewsFeedResponse {
  @ApiProperty({
    type: [String],
    example: ['AAPL', 'MSFT'],
    description: 'Holdings and watchlist symbols used (max 10)',
  })
  symbols!: string[];

  @ApiProperty({
    type: [String],
    example: [],
    description: 'Symbols whose news could not be loaded this time',
  })
  unavailableSymbols!: string[];
}
