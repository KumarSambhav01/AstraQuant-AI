import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  CreateTransactionPayload,
  PaginatedTransactions,
  PortfolioSummary,
  PortfolioTransaction,
  TransactionFilters,
} from "@/types/portfolio";

export const portfolioService = {
  /** Totals plus holdings with allocation (GET /portfolio). */
  getSummary: (): Promise<PortfolioSummary> =>
    unwrap(apiClient.get<ApiResponse<PortfolioSummary>>("/portfolio")),

  listTransactions: (filters: TransactionFilters): Promise<PaginatedTransactions> =>
    unwrap(
      apiClient.get<ApiResponse<PaginatedTransactions>>("/portfolio/transactions", {
        params: filters,
      }),
    ),

  createTransaction: (payload: CreateTransactionPayload): Promise<PortfolioTransaction> =>
    unwrap(
      apiClient.post<ApiResponse<PortfolioTransaction>>("/portfolio/transactions", payload),
    ),

  deleteTransaction: async (id: string): Promise<void> => {
    await apiClient.delete(`/portfolio/transactions/${encodeURIComponent(id)}`);
  },
};
