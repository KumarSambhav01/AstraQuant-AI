"use client";

import axios from "axios";
import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { stocksService } from "@/services/stocks.service";
import type { PriceHistoryRange } from "@/types/market";
import { watchlistService } from "@/services/watchlist.service";

export const stockKeys = {
  quote: (symbol: string) => ["stocks", "quote", symbol] as const,
  history: (symbol: string, range: PriceHistoryRange) => ["stocks", "history", symbol, range] as const,
};

export const watchlistKeys = {
  all: ["watchlist"] as const,
};

/** HTTP status of a failed request, if it reached the server. */
export function getErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

/** Retry network/5xx failures once; a 4xx (unknown symbol, bad input) won't change on retry. */
function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);

  return failureCount < 1 && (status === undefined || status >= 500);
}

export const quoteQueryOptions = (symbol: string) =>
  queryOptions({
    queryKey: stockKeys.quote(symbol),
    queryFn: () => stocksService.getQuote(symbol),
    // Backend caches quotes for 5 minutes; refresh once a minute while visible.
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: retryUnlessClientError,
  });

export function useStockQuote(symbol: string) {
  return useQuery({ ...quoteQueryOptions(symbol), enabled: symbol.length > 0 });
}

/** Price history for NSE/BSE symbols (the backend caches it for 30 minutes). */
export function usePriceHistory(symbol: string, range: PriceHistoryRange) {
  return useQuery({
    queryKey: stockKeys.history(symbol, range),
    queryFn: () => stocksService.getHistory(symbol, range),
    enabled: symbol.length > 0,
    staleTime: 15 * 60_000,
    placeholderData: keepPreviousData,
    retry: retryUnlessClientError,
  });
}

export function useWatchlist() {
  return useQuery({
    queryKey: watchlistKeys.all,
    queryFn: watchlistService.list,
    retry: retryUnlessClientError,
  });
}

export function useAddToWatchlist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (symbol: string) => {
      // The watchlist API accepts any well-formed symbol, so confirm it has market data first.
      // A 404 ("No market data found for …") is surfaced as-is; other quote failures don't block adding.
      try {
        await queryClient.fetchQuery(quoteQueryOptions(symbol));
      } catch (error) {
        if (getErrorStatus(error) === 404) throw error;
      }

      return watchlistService.add(symbol);
    },
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: watchlistKeys.all }),
  });
}

export function useRemoveFromWatchlist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: watchlistService.remove,
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: watchlistKeys.all }),
  });
}
