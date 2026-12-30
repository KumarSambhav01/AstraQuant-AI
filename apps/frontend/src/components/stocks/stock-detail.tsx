"use client";

import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, FileSearch, SearchX } from "lucide-react";

import { PriceFlash } from "@/components/common/price-flash";
import { QueryError } from "@/components/common/query-error";
import { SectionBoundary } from "@/components/common/section-boundary";
import { SymbolBadge } from "@/components/common/symbol-badge";
import { StaleNotice } from "@/components/markets/stale-notice";
import { CompanyNews } from "@/components/news/company-news";
import { PriceChange } from "@/components/market/price-change";
import { SetAlertDialog } from "@/components/notifications/set-alert-dialog";
import { TradingViewChart } from "@/components/stocks/tradingview-chart";
import { WatchlistToggleButton } from "@/components/stocks/watchlist-toggle-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { getErrorStatus, useStockQuote } from "@/hooks/use-stocks";
import { useMoney } from "@/hooks/use-money";
import { getApiErrorMessages } from "@/lib/api";
import { INDIAN_DATA_UNAVAILABLE, isIndianSymbol } from "@/lib/currency";
import { formatDateTime } from "@/lib/format";
import { symbolSchema } from "@/lib/validations/watchlist";
import { ExplainPageButton } from "@/components/voice/explain-page-button";

/** recharts loads only for NSE/BSE stocks, which use our own chart instead of TradingView. */
const PriceHistoryChart = dynamic(
  () => import("@/components/stocks/price-history-chart").then((m) => m.PriceHistoryChart),
  { ssr: false, loading: () => <Skeleton className="h-96 w-full rounded-xl" /> },
);

function NotFoundState({ title, message }: { title: string; message: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-muted">
          <SearchX className="size-5 text-muted-foreground" />
        </div>
        <p className="mt-4 font-medium">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}

const STATS = [
  { key: "open", label: "Open" },
  { key: "previousClose", label: "Previous close" },
  { key: "high", label: "Day high" },
  { key: "low", label: "Day low" },
] as const;

export function StockDetail({ symbol }: { symbol: string }) {
  const valid = symbolSchema.safeParse(symbol);
  const quote = useStockQuote(valid.success ? valid.data : "");
  const money = useMoney();
  const indian = valid.success && isIndianSymbol(valid.data);

  const header = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <Link
          href={ROUTES.watchlist}
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2.5 mb-2" })}
        >
          <ArrowLeft />
          Watchlist
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          <SymbolBadge symbol={symbol} size="md" />
          <h1 className="truncate text-2xl font-semibold tracking-tight">{symbol}</h1>
        </div>
      </div>
      {valid.success && quote.isSuccess && (
        <div className="flex flex-wrap gap-2">
          <ExplainPageButton page="stock" symbol={valid.data} />
          {!indian && (
            <Link href={ROUTES.researchCompany(valid.data)} className={buttonVariants({ variant: "outline" })}>
              <FileSearch />
              Research
            </Link>
          )}
          <SetAlertDialog symbol={valid.data} />
          <WatchlistToggleButton symbol={valid.data} />
        </div>
      )}
    </div>
  );

  let body: ReactNode;

  if (!valid.success) {
    body = (
      <NotFoundState
        title="Invalid symbol"
        message={valid.error.issues[0]?.message ?? "Check the symbol and try again."}
      />
    );
  } else if (quote.isPending) {
    body = (
      <Card>
        <CardContent className="space-y-6 py-2">
          <div className="space-y-2">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {STATS.map((stat) => (
              <Skeleton key={stat.key} className="h-12" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  } else if (quote.isError) {
    body =
      getErrorStatus(quote.error) === 404 ? (
        <NotFoundState
          title="Symbol not found"
          message={getApiErrorMessages(quote.error)[0]}
        />
      ) : (
        <QueryError
          error={quote.error}
          onRetry={() => quote.refetch()}
          retrying={quote.isFetching}
        />
      );
  } else {
    const data = quote.data;
    const currency = data.currency ?? "USD";

    body = (
      <div className="space-y-4">
        <Card>
          <CardContent className="py-2">
            <p className="text-[clamp(1.75rem,1.2rem+2.5vw,2.25rem)] font-semibold tracking-tight whitespace-nowrap tabular-nums">
              <PriceFlash value={data.price}>{money.format(data.price, currency, { precise: true })}</PriceFlash>
            </p>
            {money.displayCurrency !== currency && (
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                {money.formatIn(data.price, currency, { precise: true })} in {currency}
              </p>
            )}
            <PriceChange
              change={data.change}
              changePercent={data.changePercent}
              currency={currency}
              className="mt-2 text-sm"
            />
            {data.stale && (
              <div className="mt-3">
                <StaleNotice>
                  Showing the last saved price
                  {data.fetchedAt ? `, from ${formatDateTime(data.fetchedAt)}` : ""}: the market data provider is
                  unavailable.
                </StaleNotice>
              </div>
            )}
            {data.timestamp > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                As of {new Date(data.timestamp * 1000).toLocaleString()} · Trades in {currency}
                {indian && ` on ${data.exchange === "BSE" ? "BSE" : "NSE"}`}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Today</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-2">
              {STATS.map((stat) => (
                <div key={stat.key} className="rounded-xl bg-muted/60 p-3">
                  <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {money.format(data[stat.key], currency, { precise: true })}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-3 sm:p-4 lg:p-6">
      {header}
      {!valid.success || (quote.isError && getErrorStatus(quote.error) === 404) ? (
        body
      ) : (
        <>
          {/* Laptops: chart beside the figures. Phones: figures first. */}
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
            <div className="min-w-0 xl:order-last">{body}</div>
            <SectionBoundary label="Chart">
              {indian ? <PriceHistoryChart symbol={valid.data} /> : <TradingViewChart symbol={valid.data} />}
            </SectionBoundary>
          </div>
          {indian ? (
            <Card>
              <CardHeader>
                <CardTitle>Research and news</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {INDIAN_DATA_UNAVAILABLE}: company research and news cover US-listed companies only for now.
                </p>
              </CardContent>
            </Card>
          ) : (
            <SectionBoundary label="Company news">
              <CompanyNews symbol={valid.data} />
            </SectionBoundary>
          )}
        </>
      )}
    </div>
  );
}
