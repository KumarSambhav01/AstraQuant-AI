"use client";

import { keepPreviousData, queryOptions, useMutation, useQuery } from "@tanstack/react-query";

import { getErrorStatus } from "@/hooks/use-stocks";
import { researchService } from "@/services/research.service";

export const researchKeys = {
  all: ["research"] as const,
  search: (query: string) => [...researchKeys.all, "search", query.toLowerCase()] as const,
  india: (symbol: string) => [...researchKeys.all, "india", symbol] as const,
  report: (symbol: string) => [...researchKeys.all, "report", symbol] as const,
};

function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);

  return failureCount < 1 && (status === undefined || status >= 500);
}

/** Backend caches results for 24 h. */
export const symbolSearchOptions = (query: string) =>
  queryOptions({
    queryKey: researchKeys.search(query),
    queryFn: ({ signal }) => researchService.search(query, signal),
    staleTime: 10 * 60_000,
  });

/** Symbol search by name or ticker. Pass "" to disable. */
export function useSymbolSearch(query: string) {
  return useQuery({
    ...symbolSearchOptions(query),
    enabled: query.length > 0,
    // Keep the last suggestions on screen while the next query loads.
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useCompanyReport(symbol: string) {
  return useQuery({
    queryKey: researchKeys.report(symbol),
    queryFn: () => researchService.report(symbol),
    enabled: symbol.length > 0,
    staleTime: 10 * 60_000,
    retry: retryUnlessClientError,
  });
}

/** Pass "" to disable. */
export function useIndianCompany(symbol: string) {
  return useQuery({
    queryKey: researchKeys.india(symbol),
    queryFn: () => researchService.indianCompany(symbol),
    enabled: symbol.length > 0,
    staleTime: 10 * 60_000,
    retry: retryUnlessClientError,
  });
}

/** Generated only when the user asks (POST). */
export function useResearchBrief() {
  return useMutation({
    mutationFn: researchService.brief,
    retry: false,
  });
}
