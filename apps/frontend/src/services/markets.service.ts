import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { EarningsCalendar, MarketOverview } from "@/types/markets";

export const marketsService = {
  overview: (): Promise<MarketOverview> =>
    unwrap(apiClient.get<ApiResponse<MarketOverview>>("/markets/overview")),

  earnings: (): Promise<EarningsCalendar> =>
    unwrap(apiClient.get<ApiResponse<EarningsCalendar>>("/markets/earnings")),
};
