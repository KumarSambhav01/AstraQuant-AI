import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { ForYouNewsFeed, NewsCategory, NewsFeed, NewsPageParams } from "@/types/news";

export const newsService = {
  market: (category: NewsCategory, params: NewsPageParams = {}): Promise<NewsFeed> =>
    unwrap(apiClient.get<ApiResponse<NewsFeed>>("/news", { params: { category, ...params } })),

  company: (symbol: string, params: NewsPageParams = {}): Promise<NewsFeed> =>
    unwrap(
      apiClient.get<ApiResponse<NewsFeed>>(`/news/company/${encodeURIComponent(symbol)}`, {
        params,
      }),
    ),

  forYou: (params: NewsPageParams = {}): Promise<ForYouNewsFeed> =>
    unwrap(apiClient.get<ApiResponse<ForYouNewsFeed>>("/news/for-you", { params })),
};
