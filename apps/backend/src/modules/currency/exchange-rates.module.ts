import { Module } from '@nestjs/common';

import { ExchangeRatesService } from './exchange-rates.service';

/** Rates only (no routes), so AuthModule and PortfolioModule can import it. */
@Module({
  providers: [ExchangeRatesService],
  exports: [ExchangeRatesService],
})
export class ExchangeRatesModule {}
