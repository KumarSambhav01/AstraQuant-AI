import axios from "axios";
import { QueryClient } from "@tanstack/react-query";

/** Retry network errors and 5xx (not 501), never other 4xx: those won't change on retry. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;

    if (status === undefined) return error.code !== "ERR_CANCELED";

    return status === 408 || status === 429 || (status >= 500 && status !== 501);
  }

  return true;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
      // Cached data shows at once when a page is revisited; stale data refetches in the background.
      staleTime: 1000 * 60,
      gcTime: 1000 * 60 * 10,
    },
    mutations: {
      // A mutation is only retried when it never reached the server.
      // (ERR_NETWORK, not a timeout, which may have been processed).
      retry: (failureCount, error) =>
        failureCount < 1 && axios.isAxiosError(error) && error.code === "ERR_NETWORK",
    },
  },
});
