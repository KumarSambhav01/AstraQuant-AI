import { Injectable } from '@nestjs/common';

import {
  MarketDataService,
  MarketQuote,
  type PriceHistoryRange,
} from '../market-data';

import type { PriceHistoryResponse } from './dto/price-history.dto';

@Injectable()
export class StocksService {
  constructor(
    private readonly marketDataService: MarketDataService,
  ) {}

  async getStock(symbol: string): Promise<MarketQuote> {
    // Falls back to the last saved quote (stale: true) when the provider fails.
    return this.marketDataService.getLatestQuote(symbol);
  }

  async getHistory(
    symbol: string,
    range: PriceHistoryRange,
  ): Promise<PriceHistoryResponse> {
    const { data, stale, fetchedAt } =
      await this.marketDataService.getPriceHistory(symbol, range);

    return { ...data, stale, fetchedAt };
  }
}
