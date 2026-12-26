import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { PriceHistory, PriceHistoryRange, StockQuote } from "@/types/market";

export const stocksService = {
  getQuote: (symbol: string): Promise<StockQuote> =>
    unwrap(
      apiClient.get<ApiResponse<StockQuote>>(
        `/stocks/${encodeURIComponent(symbol)}`,
      ),
    ),

  /** Daily closes (weekly for 5Y); NSE/BSE symbols only. */
  getHistory: (symbol: string, range: PriceHistoryRange): Promise<PriceHistory> =>
    unwrap(
      apiClient.get<ApiResponse<PriceHistory>>(
        `/stocks/${encodeURIComponent(symbol)}/history`,
        { params: { range } },
      ),
    ),
};
