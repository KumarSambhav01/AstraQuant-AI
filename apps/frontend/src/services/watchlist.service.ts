import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { WatchlistItem } from "@/types/market";

export const watchlistService = {
  list: (): Promise<WatchlistItem[]> =>
    unwrap(apiClient.get<ApiResponse<WatchlistItem[]>>("/watchlists")),

  add: (symbol: string): Promise<WatchlistItem> =>
    unwrap(apiClient.post<ApiResponse<WatchlistItem>>("/watchlists", { symbol })),

  remove: async (symbol: string): Promise<void> => {
    await apiClient.delete(`/watchlists/${encodeURIComponent(symbol)}`);
  },
};
