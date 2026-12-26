import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  CreateTransactionPayload,
  PaginatedTransactions,
  PortfolioSummary,
  PortfolioTransaction,
  TransactionFilters,
} from "@/types/portfolio";
import type { PortfolioRisk } from "@/types/risk";

export const portfolioService = {
  /** Totals plus holdings with allocation (GET /portfolio). */
  getSummary: (): Promise<PortfolioSummary> =>
    unwrap(apiClient.get<ApiResponse<PortfolioSummary>>("/portfolio")),

  /** Concentration, industry exposure, beta and a 10% market-fall estimate (GET /portfolio/risk). */
  getRisk: (): Promise<PortfolioRisk> =>
    unwrap(apiClient.get<ApiResponse<PortfolioRisk>>("/portfolio/risk")),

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
