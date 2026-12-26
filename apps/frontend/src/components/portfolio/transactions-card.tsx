"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, History, Loader2, Search, Trash2, X } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { SymbolBadge } from "@/components/common/symbol-badge";
import { DeleteTransactionDialog } from "@/components/portfolio/delete-transaction-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROUTES } from "@/constants/routes";
import { usePortfolioTransactions } from "@/hooks/use-portfolio";
import { useMoney } from "@/hooks/use-money";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SYMBOL_PATTERN } from "@/lib/validations/watchlist";
import type { PortfolioTransaction, TransactionType } from "@/types/portfolio";

const PAGE_SIZE = 10;

type TypeFilter = TransactionType | "ALL";

interface Filters {
  symbol: string;
  type: TypeFilter;
  /** "YYYY-MM-DD" from <input type="date">, local day. */
  from: string;
  to: string;
}

const NO_FILTERS: Filters = { symbol: "", type: "ALL", from: "", to: "" };

/** Local day bounds as ISO instants, so "to" includes the whole selected day. */
const startOfDay = (day: string) => new Date(`${day}T00:00:00`).toISOString();
const endOfDay = (day: string) => new Date(`${day}T23:59:59.999`).toISOString();

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "BUY", label: "Buys" },
  { value: "SELL", label: "Sells" },
];

export function TransactionsCard() {
  const money = useMoney();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [symbolDraft, setSymbolDraft] = useState("");
  const [symbolError, setSymbolError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<PortfolioTransaction | null>(null);

  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);

  const transactions = usePortfolioTransactions({
    page,
    limit: PAGE_SIZE,
    ...(filters.symbol ? { symbol: filters.symbol } : {}),
    ...(filters.type !== "ALL" ? { type: filters.type } : {}),
    ...(filters.from && !rangeInvalid ? { from: startOfDay(filters.from) } : {}),
    ...(filters.to && !rangeInvalid ? { to: endOfDay(filters.to) } : {}),
  });

  const updateFilters = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const applySymbol = (event: FormEvent) => {
    event.preventDefault();
    const symbol = symbolDraft.trim().toUpperCase();

    if (symbol && (symbol.length > 20 || !SYMBOL_PATTERN.test(symbol))) {
      setSymbolError("Symbols use only letters, digits, \".\" or \"-\" (max 20)");
      return;
    }

    setSymbolError(null);
    updateFilters({ symbol });
  };

  const clearFilters = () => {
    setSymbolDraft("");
    setSymbolError(null);
    updateFilters(NO_FILTERS);
  };

  const hasFilters =
    filters.symbol !== "" || filters.type !== "ALL" || filters.from !== "" || filters.to !== "";

  const data = transactions.data;
  const pagination = data?.pagination;

  // Deleting the last row of a page leaves it empty: step back a page.
  if (data && data.items.length === 0 && page > 1 && !transactions.isPlaceholderData) {
    setPage((current) => Math.max(1, Math.min(current - 1, pagination?.totalPages ?? 1)));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Transaction history</CardTitle>
        <CardDescription>Newest first. Deleting a transaction recalculates your holdings.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 px-0">
        <div className="flex flex-col gap-3 px-4 lg:flex-row lg:flex-wrap lg:items-end">
          <form onSubmit={applySymbol} className="space-y-1">
            <label htmlFor="tx-filter-symbol" className="text-xs font-medium text-muted-foreground">
              Symbol
            </label>
            <div className="flex gap-2">
              <Input
                id="tx-filter-symbol"
                value={symbolDraft}
                onChange={(event) => setSymbolDraft(event.target.value)}
                placeholder="Any"
                autoComplete="off"
                spellCheck={false}
                maxLength={20}
                className="w-full uppercase placeholder:normal-case lg:w-32"
                aria-invalid={Boolean(symbolError)}
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Filter by symbol">
                <Search />
              </Button>
            </div>
          </form>

          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground" id="tx-filter-type">
              Type
            </span>
            <div role="radiogroup" aria-labelledby="tx-filter-type" className="flex gap-1 rounded-lg bg-muted p-1">
              {TYPE_OPTIONS.map((option) => {
                const selected = filters.type === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateFilters({ type: option.value })}
                    className={cn(
                      "h-7 flex-1 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected
                        ? "bg-background text-foreground shadow-sm dark:bg-input/50"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="tx-filter-from" className="text-xs font-medium text-muted-foreground">
                From
              </label>
              <Input
                id="tx-filter-from"
                type="date"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(event) => updateFilters({ from: event.target.value })}
                aria-invalid={rangeInvalid}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="tx-filter-to" className="text-xs font-medium text-muted-foreground">
                To
              </label>
              <Input
                id="tx-filter-to"
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(event) => updateFilters({ to: event.target.value })}
                aria-invalid={rangeInvalid}
              />
            </div>
          </div>

          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters} className="self-start lg:self-end">
              <X />
              Clear filters
            </Button>
          )}
        </div>

        {(symbolError || rangeInvalid) && (
          <p className="px-4 text-xs text-destructive" role="alert">
            {symbolError ?? "\"From\" must be on or before \"To\". The date filter is ignored."}
          </p>
        )}

        {transactions.isPending ? (
          <div className="space-y-3 border-t px-4 pt-4" aria-busy>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : transactions.isError ? (
          <div className="border-t px-4 pt-4">
            <QueryError
              error={transactions.error}
              onRetry={() => transactions.refetch()}
              retrying={transactions.isFetching}
            />
          </div>
        ) : data!.items.length === 0 ? (
          <EmptyState
            className="border-t"
            icon={History}
            title={hasFilters ? "No transactions match these filters" : "No transactions yet"}
            description={
              hasFilters
                ? "Try a different symbol, type or date range."
                : "Add your first buy to start tracking your portfolio."
            }
            action={
              hasFilters ? (
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className={cn("border-t transition-opacity", transactions.isPlaceholderData && "opacity-60")}>
            <Table cards className="md:min-w-[760px] max-md:pt-4">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Symbol</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Fees</TableHead>
                  <TableHead className="text-right">Net amount</TableHead>
                  <TableHead className="w-12 pr-4">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data!.items.map((transaction) => (
                  <TableRow key={transaction.id}>
                    <TableCell className="pl-4 whitespace-nowrap text-muted-foreground max-md:text-sm! max-md:font-medium!">
                      {formatDateTime(transaction.executedAt)}
                    </TableCell>
                    <TableCell data-label="Type">
                      <Badge
                        variant={transaction.type === "BUY" ? "secondary" : "outline"}
                        className={cn(
                          transaction.type === "BUY"
                            ? "text-primary"
                            : "text-highlight-text",
                        )}
                      >
                        {transaction.type}
                      </Badge>
                    </TableCell>
                    <TableCell data-label="Symbol">
                      <Link
                        href={ROUTES.stock(transaction.symbol)}
                        className="inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 transition-colors hover:text-primary hover:underline md:min-h-0"
                      >
                        <SymbolBadge symbol={transaction.symbol} className="max-md:hidden" />
                        {transaction.symbol}
                      </Link>
                    </TableCell>
                    <TableCell data-label="Quantity" className="text-right tabular-nums">
                      {formatQuantity(transaction.quantity)}
                    </TableCell>
                    <TableCell data-label="Price" className="text-right tabular-nums">
                      {/* Recorded in the stock's own currency; converted for display, original alongside. */}
                      {money.format(transaction.price, transaction.currency, { precise: true, withOriginal: true })}
                    </TableCell>
                    <TableCell data-label="Fees" className="text-right tabular-nums text-muted-foreground">
                      {money.format(transaction.fees, transaction.currency, { precise: true })}
                    </TableCell>
                    <TableCell data-label="Net amount" className="text-right font-semibold tabular-nums">
                      {money.format(transaction.netAmount, transaction.currency, { withOriginal: true })}
                    </TableCell>
                    <TableCell className="pr-4 max-md:justify-end!">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setPendingDelete(transaction)}
                        aria-label={`Delete ${transaction.type} ${transaction.symbol} transaction`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {pagination && pagination.total > 0 && (
          <div className="flex items-center justify-between gap-2 border-t px-4 pt-4 text-sm">
            <span className="text-muted-foreground">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)} · {pagination.total}{" "}
              {pagination.total === 1 ? "transaction" : "transactions"}
              {transactions.isFetching && (
                <Loader2 className="ml-2 inline size-3.5 animate-spin" aria-label="Loading" />
              )}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={!pagination.hasPreviousPage || transactions.isPlaceholderData}
              >
                <ChevronLeft />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => current + 1)}
                disabled={!pagination.hasNextPage || transactions.isPlaceholderData}
              >
                Next
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      <DeleteTransactionDialog transaction={pendingDelete} onClose={() => setPendingDelete(null)} />
    </Card>
  );
}
