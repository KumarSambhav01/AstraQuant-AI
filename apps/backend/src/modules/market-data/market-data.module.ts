import { Module } from '@nestjs/common';

import { MarketDataController } from './market-data.controller';
import { MarketDataService } from './market-data.service';
import { INDIAN_MARKET_PROVIDER } from './providers/market-data-provider';
import { YahooFinanceProvider } from './providers/yahoo-finance.provider';

@Module({
  controllers: [MarketDataController],
  providers: [
    MarketDataService,
    // Swap the NSE/BSE source here; callers only see MarketDataService.
    { provide: INDIAN_MARKET_PROVIDER, useClass: YahooFinanceProvider },
  ],
  exports: [MarketDataService],
})
export class MarketDataModule {}
