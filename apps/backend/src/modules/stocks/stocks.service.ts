import { Injectable } from '@nestjs/common';

import {
  MarketDataService,
  MarketQuote,
} from '../market-data';

@Injectable()
export class StocksService {
  constructor(
    private readonly marketDataService: MarketDataService,
  ) {}

  async getStock(symbol: string): Promise<MarketQuote> {
    // Falls back to the last saved quote (stale: true) when Finnhub fails.
    return this.marketDataService.getLatestQuote(symbol);
  }
}