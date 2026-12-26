"use client";

import { useQuery } from "@tanstack/react-query";

import { getErrorStatus } from "@/hooks/use-stocks";
import { marketsService } from "@/services/markets.service";

export const marketsKeys = {
  all: ["markets"] as const,
  overview: () => [...marketsKeys.all, "overview"] as const,
  earnings: () => [...marketsKeys.all, "earnings"] as const,
};

function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);

  return failureCount < 1 && (status === undefined || status >= 500);
}

/** Backend quotes are cached for 5 minutes; refresh once a minute while visible. */
export function useMarketOverview() {
  return useQuery({
    queryKey: marketsKeys.overview(),
    queryFn: marketsService.overview,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: retryUnlessClientError,
  });
}

export function useEarningsCalendar() {
  return useQuery({
    queryKey: marketsKeys.earnings(),
    queryFn: marketsService.earnings,
    staleTime: 30 * 60_000,
    retry: retryUnlessClientError,
  });
}
