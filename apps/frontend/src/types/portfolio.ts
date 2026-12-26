/** Mirrors backend portfolio-response.dto.ts. Money, quantities and percents are decimal strings. */

export type TransactionType = "BUY" | "SELL";

export interface PortfolioTransaction {
  id: string;
  symbol: string;
  type: TransactionType;
  quantity: string;
  price: string;
  fees: string;
  /** quantity * price */
  grossAmount: string;
  /** BUY: gross + fees, SELL: gross - fees */
  netAmount: string;
  currency: string;
  executedAt: string;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedTransactions {
  items: PortfolioTransaction[];
  pagination: PaginationInfo;
}

export interface Holding {
  symbol: string;
  quantity: string;
  averageCost: string;
  costBasis: string;
  /** null when the quote is unavailable (and so are the fields derived from it). */
  price: string | null;
  marketValue: string | null;
  unrealizedPnl: string | null;
  unrealizedPnlPercent: string | null;
  realizedPnl: string;
  /** Percent of the priced portfolio value. */
  allocationPercent: string | null;
}

export interface PortfolioTotals {
  investedAmount: string;
  currentValue: string;
  unrealizedPnl: string;
  realizedPnl: string;
  totalPnl: string;
  capitalDeployed: string;
  totalReturnPercent: string;
}

export interface PortfolioHoldings {
  currency: string;
  holdings: Holding[];
  pricesComplete: boolean;
  unpricedSymbols: string[];
  /** Priced with the last saved quote because the provider failed. */
  stalePriceSymbols?: string[];
  asOf: string;
}

export interface PortfolioSummary extends PortfolioHoldings {
  totals: PortfolioTotals;
  holdingsCount: number;
}

/** Body of POST /portfolio/transactions (CreateTransactionDto). */
export interface CreateTransactionPayload {
  symbol: string;
  type: TransactionType;
  quantity: string;
  price: string;
  fees?: string;
  executedAt?: string;
  notes?: string;
}

/** Query of GET /portfolio/transactions (ListTransactionsQueryDto). */
export interface TransactionFilters {
  page?: number;
  limit?: number;
  symbol?: string;
  type?: TransactionType;
  from?: string;
  to?: string;
}
