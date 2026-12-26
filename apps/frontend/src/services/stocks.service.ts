import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { StockQuote } from "@/types/market";

export const stocksService = {
  getQuote: (symbol: string): Promise<StockQuote> =>
    unwrap(
      apiClient.get<ApiResponse<StockQuote>>(
        `/stocks/${encodeURIComponent(symbol)}`,
      ),
    ),
};
