"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { getErrorStatus } from "@/hooks/use-stocks";
import { newsService } from "@/services/news.service";
import type { NewsCategory, NewsFeed } from "@/types/news";

export type NewsFeedKey = "for-you" | NewsCategory;

export const NEWS_PAGE_SIZE = 20;

/** Backend caches feeds for 10 minutes, so refetching sooner rarely changes anything. */
const NEWS_STALE_TIME = 5 * 60_000;

export const newsKeys = {
  all: ["news"] as const,
  feed: (feed: NewsFeedKey) => [...newsKeys.all, "feed", feed] as const,
  company: (symbol: string, limit: number) => [...newsKeys.all, "company", symbol, limit] as const,
  latest: (limit: number) => [...newsKeys.all, "latest", limit] as const,
};

function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);

  return failureCount < 1 && (status === undefined || status >= 500);
}

const fetchFeed = (feed: NewsFeedKey, page: number): Promise<NewsFeed> =>
  feed === "for-you"
    ? newsService.forYou({ page, limit: NEWS_PAGE_SIZE })
    : newsService.market(feed, { page, limit: NEWS_PAGE_SIZE });

/** A /news tab, loaded page by page ("Load more"). */
export function useNewsFeed(feed: NewsFeedKey) {
  return useInfiniteQuery({
    queryKey: newsKeys.feed(feed),
    queryFn: ({ pageParam }) => fetchFeed(feed, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.hasNextPage ? last.pagination.page + 1 : undefined,
    staleTime: NEWS_STALE_TIME,
    retry: retryUnlessClientError,
  });
}

export function useCompanyNews(symbol: string, limit: number) {
  return useQuery({
    queryKey: newsKeys.company(symbol, limit),
    queryFn: () => newsService.company(symbol, { limit }),
    enabled: symbol.length > 0,
    staleTime: NEWS_STALE_TIME,
    retry: retryUnlessClientError,
  });
}

/** Newest general market headlines (dashboard). */
export function useLatestNews(limit: number) {
  return useQuery({
    queryKey: newsKeys.latest(limit),
    queryFn: () => newsService.market("general", { limit }),
    staleTime: NEWS_STALE_TIME,
    retry: retryUnlessClientError,
  });
}
