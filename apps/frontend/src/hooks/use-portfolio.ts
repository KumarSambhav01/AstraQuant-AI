"use client";

import axios from "axios";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { portfolioService } from "@/services/portfolio.service";
import type { TransactionFilters } from "@/types/portfolio";

export const portfolioKeys = {
  all: ["portfolio"] as const,
  summary: () => [...portfolioKeys.all, "summary"] as const,
  risk: () => [...portfolioKeys.all, "risk"] as const,
  transactions: (filters: TransactionFilters) =>
    [...portfolioKeys.all, "transactions", filters] as const,
};

/** Retry network/5xx failures once; a 4xx won't change on retry. */
function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  return failureCount < 1 && (status === undefined || status >= 500);
}

export function usePortfolioSummary() {
  return useQuery({
    queryKey: portfolioKeys.summary(),
    queryFn: portfolioService.getSummary,
    // Valued at live quotes (cached 5 min by the backend): refresh once a minute while visible.
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: retryUnlessClientError,
  });
}

/** Only fetched while the Risk tab is shown (`enabled`). Writes invalidate it with the rest. */
export function usePortfolioRisk(enabled: boolean) {
  return useQuery({
    queryKey: portfolioKeys.risk(),
    queryFn: portfolioService.getRisk,
    enabled,
    staleTime: 60_000,
    retry: retryUnlessClientError,
  });
}

export function usePortfolioTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: portfolioKeys.transactions(filters),
    queryFn: () => portfolioService.listTransactions(filters),
    placeholderData: keepPreviousData,
    retry: retryUnlessClientError,
  });
}

/** Every write changes totals, holdings and history: refetch all portfolio queries. */
function useInvalidatePortfolio() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
}

export function useCreateTransaction() {
  const invalidate = useInvalidatePortfolio();

  return useMutation({
    mutationFn: portfolioService.createTransaction,
    retry: false,
    onSettled: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidatePortfolio();

  return useMutation({
    mutationFn: portfolioService.deleteTransaction,
    retry: false,
    onSettled: invalidate,
  });
}
