import { ApiProperty } from '@nestjs/swagger';

export class RatesAttributionResponse {
  @ApiProperty({ example: 'Exchange Rate API' })
  name!: string;

  @ApiProperty({ example: 'https://www.exchangerate-api.com' })
  url!: string;
}

export class ExchangeRatesResponse {
  @ApiProperty({ example: 'USD' })
  base!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { USD: '1', INR: '85.4512', EUR: '0.9213' },
    description: 'Units of each currency per 1 USD (decimal strings)',
  })
  rates!: Record<string, string>;

  @ApiProperty({ example: '2026-12-26T00:02:31.000Z' })
  updatedAt!: string;

  @ApiProperty({ example: '2026-12-27T00:25:01.000Z' })
  nextUpdateAt!: string;

  @ApiProperty({
    description: 'The provider failed; these are the last saved rates',
  })
  stale!: boolean;

  @ApiProperty({ type: RatesAttributionResponse })
  attribution!: RatesAttributionResponse;
}
