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
  /** The stock's own currency (price, fees, amounts). */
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

/** Native fields are in `currency`; *Usd fields are converted at the current rate. */
export interface Holding {
  symbol: string;
  currency: string;
  quantity: string;
  averageCost: string;
  costBasis: string;
  /** null when the quote is unavailable (and so are the fields derived from it). */
  price: string | null;
  marketValue: string | null;
  unrealizedPnl: string | null;
  unrealizedPnlPercent: string | null;
  realizedPnl: string;
  /** Percent of the priced portfolio value (in USD). */
  allocationPercent: string | null;
  /** Units of `currency` per 1 USD; null without a rate. */
  usdRate: string | null;
  costBasisUsd: string | null;
  marketValueUsd: string | null;
  unrealizedPnlUsd: string | null;
  realizedPnlUsd: string | null;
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
  /** Currency of the totals: always USD. */
  currency: string;
  holdings: Holding[];
  pricesComplete: boolean;
  unpricedSymbols: string[];
  /** Priced with the last saved quote because the provider failed. */
  stalePriceSymbols?: string[];
  /** Left out of the USD totals: no exchange rate was available. */
  unconvertedSymbols: string[];
  /** Rates used for non-USD holdings (units per 1 USD); null when all holdings are USD. */
  exchangeRates: { base: string; rates: Record<string, string>; updatedAt: string; stale: boolean } | null;
  /** Set when non-USD holdings were converted: currency gains are not included. */
  currencyNote: string | null;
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
