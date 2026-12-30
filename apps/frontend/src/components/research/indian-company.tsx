"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { FileText, Info } from "lucide-react";

import { PriceWithOriginal } from "@/components/common/amount";
import { QueryError } from "@/components/common/query-error";
import { SectionBoundary } from "@/components/common/section-boundary";
import { PriceChange } from "@/components/market/price-change";
import { StaleNotice } from "@/components/markets/stale-notice";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useMoney } from "@/hooks/use-money";
import { useStockQuote } from "@/hooks/use-stocks";
import { formatDateOnly, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { IndianCompany } from "@/types/research";

const PriceHistoryChart = dynamic(
  () => import("@/components/stocks/price-history-chart").then((m) => m.PriceHistoryChart),
  { ssr: false, loading: () => <Skeleton className="h-96 w-full rounded-2xl" /> },
);

const RETURNS = [
  { key: "m1", label: "1 month" },
  { key: "m3", label: "3 months" },
  { key: "m6", label: "6 months" },
  { key: "y1", label: "1 year" },
] as const;

const shares = new Intl.NumberFormat("en-IN");

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-semibold [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function PriceCard({ company }: { company: IndianCompany }) {
  const quote = useStockQuote(company.symbol);
  const money = useMoney();
  const { week52High: high, week52Low: low, currency } = company;
  const price = quote.data?.price;
  const position =
    price !== undefined && high !== null && low !== null && high > low
      ? Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100))
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Price</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {quote.isPending ? (
          <Skeleton className="h-14 w-40" />
        ) : quote.isError ? (
          <QueryError error={quote.error} onRetry={() => quote.refetch()} retrying={quote.isFetching} />
        ) : (
          <div>
            <PriceWithOriginal
              value={quote.data.price}
              currency={currency}
              className="items-start text-3xl font-semibold tracking-tight"
            />
            <PriceChange
              change={quote.data.change}
              changePercent={quote.data.changePercent}
              currency={currency}
              className="mt-2 flex text-sm"
            />
            {quote.data.stale && <StaleNotice>Showing the last saved price.</StaleNotice>}
          </div>
        )}

        {high !== null && low !== null && (
          <div>
            <p className="text-xs text-muted-foreground">
              {/* A company listed this year has no full 52 weeks yet. */}
              {company.returns.y1 === null ? "Range since listing" : "52-week range"}
            </p>
            <div className="relative mt-3 h-1.5 rounded-full bg-muted">
              {position !== null && (
                <span
                  aria-hidden
                  className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-4 ring-card"
                  style={{ left: `${position}%` }}
                />
              )}
            </div>
            <dl className="mt-3 flex justify-between gap-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Low</dt>
                <dd className="font-semibold">{money.format(low, currency, { precise: true })}</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs text-muted-foreground">High</dt>
                <dd className="font-semibold">{money.format(high, currency, { precise: true })}</dd>
              </div>
            </dl>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Research page of an NSE/BSE company: everything a free source has, and a plain note on what it lacks. */
export function IndianCompanyBody({ company }: { company: IndianCompany }) {
  return (
    <div className="space-y-4">
      {company.stale && <StaleNotice>Showing the last saved company data.</StaleNotice>}

      <section aria-label="Price change" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {RETURNS.map(({ key, label }) => {
          const value = company.returns[key];

          return (
            <Card
              key={key}
              size="sm"
              className={cn(
                value !== null && value > 0 && "bg-linear-to-b from-gain/12 to-transparent to-70%",
                value !== null && value < 0 && "bg-linear-to-b from-loss/12 to-transparent to-70%",
              )}
            >
              <CardContent>
                <p className="eyebrow">{label}</p>
                <p
                  className={cn(
                    "mt-2 text-2xl font-semibold tracking-tight",
                    value !== null && value > 0 && "text-gain",
                    value !== null && value < 0 && "text-loss",
                  )}
                >
                  {value === null ? "—" : formatSignedPercent(value)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {value === null ? "Not listed that long" : "Price change"}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <SectionBoundary label="Chart">
          <PriceHistoryChart symbol={company.symbol} />
        </SectionBoundary>
        <PriceCard company={company} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Company profile</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Fact label="Sector" value={company.sector ?? "—"} />
            <Fact label="Industry" value={company.industry ?? "—"} />
            <Fact label="Exchange" value={company.exchange} />
            {/* The provider's oldest price, which for older companies is later than their listing. */}
            <Fact label="Prices available since" value={formatDateOnly(company.firstTradeDate)} />
            <Fact
              label="Average shares traded a day"
              value={company.averageVolume === null ? "—" : shares.format(company.averageVolume)}
            />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Want revenue, profit and risks?</CardTitle>
          <CardDescription>
            Free data for Indian companies has no financials, analyst ratings or earnings dates. Download the annual
            report from the company&apos;s website, upload the PDF, and ask the Copilot about it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={ROUTES.documents} className={buttonVariants({ variant: "outline", size: "lg" })}>
            <FileText />
            Upload a report
          </Link>
        </CardContent>
      </Card>

      <p className="flex gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Data: Yahoo Finance. Percentages compare prices in {company.currency} and leave out dividends. Not investment
        advice.
      </p>
    </div>
  );
}
