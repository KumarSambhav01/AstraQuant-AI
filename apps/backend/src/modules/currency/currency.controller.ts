import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards';

import { EXCHANGE_RATES } from './currency.constants';
import { ExchangeRatesResponse } from './dto/exchange-rates-response.dto';
import { ExchangeRatesService } from './exchange-rates.service';

@ApiTags('Currency')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@UseGuards(JwtAuthGuard)
@Controller('currency')
export class CurrencyController {
  constructor(private readonly exchangeRates: ExchangeRatesService) {}

  @Get('rates')
  @ApiOperation({
    summary: 'Exchange rates per 1 USD for every supported currency',
    description:
      'Cached until the provider’s next daily update; the last saved rates are returned with `stale: true` when the provider is down.',
  })
  @ApiOkResponse({ type: ExchangeRatesResponse })
  @ApiServiceUnavailableResponse({
    description: 'Provider down and no saved rates',
  })
  async getRates(): Promise<ExchangeRatesResponse> {
    const rates = await this.exchangeRates.getRates();

    return {
      ...rates,
      attribution: {
        name: EXCHANGE_RATES.ATTRIBUTION_NAME,
        url: EXCHANGE_RATES.ATTRIBUTION_URL,
      },
    };
  }
}
