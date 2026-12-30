"use client";

import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, ExternalLink, LineChart, SearchX } from "lucide-react";

import { InfoTip } from "@/components/common/info-tip";
import { QueryError } from "@/components/common/query-error";
import { SectionBoundary } from "@/components/common/section-boundary";
import { StaleNotice } from "@/components/markets/stale-notice";
import { IndianCompanyBody } from "@/components/research/indian-company";
import { ResearchBriefCard } from "@/components/research/research-brief-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useCompanyReport, useIndianCompany } from "@/hooks/use-research";
import { getErrorStatus } from "@/hooks/use-stocks";
import { useMoney } from "@/hooks/use-money";
import { getApiErrorMessages } from "@/lib/api";
import { isIndianSymbol } from "@/lib/currency";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import {
  formatDateOnly,
  formatMillions,
  formatNumber,
  formatOptionalPercent,
} from "@/lib/format";
import { symbolSchema } from "@/lib/validations/watchlist";
import { ExplainPageButton } from "@/components/voice/explain-page-button";

/** recharts is loaded only when there are ratings to chart. */
const RecommendationsChart = dynamic(
  () => import("@/components/research/recommendations-chart").then((m) => m.RecommendationsChart),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> },
);
import type { CompanyReport, ReportPart } from "@/types/research";

const PART_LABELS: Record<ReportPart, string> = {
  profile: "profile",
  metrics: "key metrics",
  recommendations: "analyst ratings",
  peers: "peers",
  nextEarnings: "next earnings",
};

const HOUR_LABELS: Record<string, string> = {
  bmo: "before market open",
  amc: "after market close",
  dmh: "during market hours",
};

function Stat({
  label,
  value,
  hint,
  tip,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  /** [term, plain-words explanation] for the "?" tip. */
  tip?: [string, string, string?];
}) {
  return (
    <div className="rounded-lg border p-3">
      <dt className="flex items-center gap-1 text-xs text-muted-foreground">
        {label}
        {tip && <InfoTip label={tip[0]} hi={tip[2]}>{tip[1]}</InfoTip>}
      </dt>
      <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="mt-0.5 text-[11px] text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function Unavailable({ what, failed }: { what: string; failed: boolean }) {
  return (
    <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
      {failed ? `Couldn't load ${what} right now.` : `No ${what} available.`}
    </p>
  );
}

function StateCard({ title, message }: { title: string; message: string }) {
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

function ReportSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-40 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

function ReportBody({ report }: { report: CompanyReport }) {
  const { profile, metrics, recommendations, peers, nextEarnings } = report;
  const failed = (part: ReportPart) => report.unavailable.includes(part);
  const money = useMoney();
  // Finnhub reports figures in the company's reporting currency (USD for most US listings).
  const currency = profile?.currency ?? "USD";
  const price = (value: number | null) => money.format(value, currency, { precise: true });
  const moneyInMillions = (value: number | null) =>
    money.format(value === null ? null : value * 1_000_000, currency, { compact: true });

  return (
    <div className="space-y-4">
      {(report.stale || report.unavailable.length > 0) && (
        <div className="space-y-1 rounded-lg border bg-muted/40 px-3 py-2">
          {report.stale && <StaleNotice />}
          {report.unavailable.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Not loaded this time: {report.unavailable.map((p) => PART_LABELS[p]).join(", ")}.
            </p>
          )}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Company profile</CardTitle>
        </CardHeader>
        <CardContent>
          {profile ? (
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Industry" value={profile.industry ?? "—"} />
              <Stat label="Exchange" value={profile.exchange ?? "—"} />
              <Stat label="Country" value={profile.country ?? "—"} />
              <Stat label="Currency" value={profile.currency ?? "—"} />
              <Stat label="Market cap" value={moneyInMillions(profile.marketCapitalization)} />
              <Stat label="Shares outstanding" value={formatMillions(profile.shareOutstanding)} />
              <Stat label="IPO" value={formatDateOnly(profile.ipo)} />
              <Stat
                label="Website"
                value={
                  profile.website ? (
                    <a
                      href={profile.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1 truncate font-medium text-primary hover:underline"
                    >
                      <span className="truncate">{new URL(profile.website).hostname}</span>
                      <ExternalLink className="size-3 shrink-0" aria-hidden />
                    </a>
                  ) : (
                    "—"
                  )
                }
              />
            </dl>
          ) : (
            <Unavailable what="company profile" failed={failed("profile")} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Key metrics</CardTitle>
          <CardDescription>Trailing twelve months (TTM) unless noted. Percentages are as reported.</CardDescription>
        </CardHeader>
        <CardContent>
          {metrics ? (
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="P/E (TTM)" value={formatNumber(metrics.peTTM)} tip={["P/E", GLOSSARY.pe, GLOSSARY_HI.pe]} />
              <Stat label="Forward P/E" value={formatNumber(metrics.forwardPE)} />
              <Stat label="P/B" value={formatNumber(metrics.pb)} />
              <Stat label="P/S (TTM)" value={formatNumber(metrics.psTTM)} />
              <Stat label="EPS (TTM)" value={price(metrics.epsTTM)} />
              <Stat label="Dividend yield" value={formatOptionalPercent(metrics.dividendYield)} />
              <Stat label="Beta" value={formatNumber(metrics.beta)} tip={["Beta", GLOSSARY.beta, GLOSSARY_HI.beta]} />
              <Stat label="Avg. volume (10 day)" value={formatMillions(metrics.averageVolume10Day)} />
              <Stat
                label="52-week high"
                value={price(metrics.week52High)}
                hint={metrics.week52HighDate ? formatDateOnly(metrics.week52HighDate) : undefined}
              />
              <Stat
                label="52-week low"
                value={price(metrics.week52Low)}
                hint={metrics.week52LowDate ? formatDateOnly(metrics.week52LowDate) : undefined}
              />
              <Stat label="Revenue growth (YoY)" value={formatOptionalPercent(metrics.revenueGrowthTTMYoy)} />
              <Stat label="EPS growth (YoY)" value={formatOptionalPercent(metrics.epsGrowthTTMYoy)} />
              <Stat label="Gross margin" value={formatOptionalPercent(metrics.grossMarginTTM)} />
              <Stat label="Net margin" value={formatOptionalPercent(metrics.netProfitMarginTTM)} />
              <Stat label="Return on equity" value={formatOptionalPercent(metrics.roeTTM)} />
              <Stat label="Debt / equity" value={formatNumber(metrics.debtToEquity)} hint={`Current ratio ${formatNumber(metrics.currentRatio)}`} />
            </dl>
          ) : (
            <Unavailable what="key metrics" failed={failed("metrics")} />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Analyst ratings</CardTitle>
            <CardDescription>Number of analysts per recommendation, by month.</CardDescription>
          </CardHeader>
          <CardContent>
            {recommendations && recommendations.length > 0 ? (
              <SectionBoundary label="Analyst ratings chart">
                <RecommendationsChart trends={recommendations} />
              </SectionBoundary>
            ) : (
              <Unavailable what="analyst ratings" failed={failed("recommendations")} />
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Next earnings</CardTitle>
            </CardHeader>
            <CardContent>
              {nextEarnings ? (
                <dl className="grid grid-cols-2 gap-3">
                  <Stat
                    label="Date"
                    value={formatDateOnly(nextEarnings.date)}
                    hint={nextEarnings.hour ? HOUR_LABELS[nextEarnings.hour] : undefined}
                  />
                  <Stat
                    label="Quarter"
                    value={
                      nextEarnings.quarter !== null && nextEarnings.year !== null
                        ? `Q${nextEarnings.quarter} ${nextEarnings.year}`
                        : "—"
                    }
                  />
                  <Stat label="EPS estimate" value={price(nextEarnings.epsEstimate)} />
                  <Stat
                    label="Revenue estimate"
                    value={money.format(nextEarnings.revenueEstimate, currency, { compact: true })}
                  />
                </dl>
              ) : (
                <Unavailable
                  what={failed("nextEarnings") ? "next earnings" : "earnings date in the next 120 days"}
                  failed={failed("nextEarnings")}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Peers</CardTitle>
              <CardDescription>Companies in the same industry, per Finnhub.</CardDescription>
            </CardHeader>
            <CardContent>
              {peers && peers.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {peers.map((peer) => (
                    <li key={peer}>
                      <Link
                        href={ROUTES.researchCompany(peer)}
                        className="inline-block rounded-full border px-3 py-1 text-sm font-medium transition-colors hover:bg-accent"
                      >
                        {peer}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <Unavailable what="peers" failed={failed("peers")} />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <SectionBoundary label="AI brief">
        <ResearchBriefCard symbol={report.symbol} />
      </SectionBoundary>
    </div>
  );
}

export function CompanyReportView({ symbol }: { symbol: string }) {
  const valid = symbolSchema.safeParse(symbol);
  // NSE/BSE companies come from another provider, with fewer facts.
  const indian = valid.success && isIndianSymbol(valid.data);
  const report = useCompanyReport(valid.success && !indian ? valid.data : "");
  const company = useIndianCompany(indian ? valid.data : "");
  const profile = report.data?.profile;
  const name = profile?.name ?? company.data?.name ?? null;
  const industry = profile?.industry ?? company.data?.industry ?? null;

  let body: ReactNode;

  if (!valid.success) {
    body = <StateCard title="Invalid symbol" message={valid.error.issues[0]?.message ?? "Check the symbol and try again."} />;
  } else if (indian) {
    body = company.isPending ? (
      <ReportSkeleton />
    ) : company.isError ? (
      getErrorStatus(company.error) === 404 ? (
        <StateCard
          title="Company not found"
          message={`There is no NSE or BSE stock with the symbol ${symbol}. Search by company name instead.`}
        />
      ) : (
        <Card>
          <CardContent>
            <QueryError error={company.error} onRetry={() => company.refetch()} retrying={company.isFetching} />
          </CardContent>
        </Card>
      )
    ) : (
      <IndianCompanyBody company={company.data} />
    );
  } else if (report.isPending) {
    body = <ReportSkeleton />;
  } else if (report.isError) {
    body =
      getErrorStatus(report.error) === 404 ? (
        <StateCard title="Company not found" message={`${getApiErrorMessages(report.error)[0]}. Try searching by company name: Indian stocks have symbols such as RELIANCE.NS.`} />
      ) : (
        <Card>
          <CardContent>
            <QueryError error={report.error} onRetry={() => report.refetch()} retrying={report.isFetching} />
          </CardContent>
        </Card>
      );
  } else {
    body = <ReportBody report={report.data} />;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href={ROUTES.research}
            className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2.5 mb-2" })}
          >
            <ArrowLeft />
            Research
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{name ?? symbol}</h1>
            {name && <Badge variant="secondary">{symbol}</Badge>}
          </div>
          {industry && <p className="mt-1 text-sm text-muted-foreground">{industry}</p>}
        </div>
        {valid.success && (
          <div className="flex flex-wrap gap-2">
            <ExplainPageButton page={indian ? "stock" : "research"} symbol={valid.data} />
            <Link href={ROUTES.stock(valid.data)} className={buttonVariants({ variant: "outline" })}>
              <LineChart />
              Price & chart
            </Link>
          </div>
        )}
      </div>

      {body}
    </div>
  );
}
