"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Gauge, Info } from "lucide-react";

import { LevelGauge } from "@/components/charts/level-gauge";
import { QueryError } from "@/components/common/query-error";
import { StaleNotice } from "@/components/markets/stale-notice";
import { OTHER_COLOR } from "@/components/portfolio/allocation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortfolioRisk } from "@/hooks/use-portfolio";
import { InfoTip } from "@/components/common/info-tip";
import { Money } from "@/components/common/amount";
import { useMoney } from "@/hooks/use-money";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { formatPercent, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ConcentrationLevel, PortfolioRisk } from "@/types/risk";

const UNCLASSIFIED = "Unclassified";
const BAR_COLOR = "var(--line-1, #7c4ddb)";

const LEVEL_STYLES: Record<ConcentrationLevel, string> = {
  low: "bg-primary/10 text-primary",
  medium: "bg-highlight/20 text-highlight-text",
  high: "bg-destructive/10 text-destructive",
};

const LEVEL_RANGES: { level: ConcentrationLevel; range: string }[] = [
  { level: "low", range: "Under 1,500" },
  { level: "medium", range: "1,500–2,500" },
  { level: "high", range: "Over 2,500" },
];

const list = (symbols: string[]) => symbols.join(", ");

function RiskStat({
  label,
  value,
  badge,
  explanation,
  tip,
}: {
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  explanation: ReactNode;
  /** [term, plain-words explanation] for the "?" tip. */
  tip?: [string, string, string?];
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription className="flex items-center gap-1">
          {label}
          {tip && <InfoTip label={tip[0]} hi={tip[2]}>{tip[1]}</InfoTip>}
        </CardDescription>
        <CardTitle className="flex min-w-0 flex-wrap items-center gap-2 text-number! font-semibold tabular-nums">
          {value}
          {badge}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{explanation}</p>
      </CardContent>
    </Card>
  );
}

function CoverageNotice({ risk }: { risk: PortfolioRisk }) {
  const { coverage, beta } = risk;
  const lines: string[] = [];

  if (coverage.unpricedSymbols.length > 0) {
    lines.push(`No live price for ${list(coverage.unpricedSymbols)}: left out of every figure below.`);
  }
  if (coverage.missingBetaSymbols.length > 0) {
    lines.push(
      `No beta for ${list(coverage.missingBetaSymbols)}: left out of the beta and market-fall estimates${
        beta ? `, which cover ${formatPercent(beta.coveragePercent)} of your priced value` : ""
      }.`,
    );
  }
  if (coverage.missingIndustrySymbols.length > 0) {
    lines.push(`No industry for ${list(coverage.missingIndustrySymbols)}: shown as “${UNCLASSIFIED}”.`);
  }
  if ((risk.unconvertedSymbols?.length ?? 0) > 0) {
    lines.push(`No exchange rate for ${list(risk.unconvertedSymbols)}: left out until rates are back.`);
  }

  if (lines.length === 0) return null;

  return (
    <div
      role="status"
      className="flex gap-2.5 rounded-lg border border-highlight/30 bg-highlight/10 px-3 py-2.5 text-sm text-highlight-text"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="space-y-1">
        <p className="font-medium">
          Covers {coverage.pricedCount} of {coverage.holdingsCount} holding{coverage.holdingsCount === 1 ? "" : "s"}
        </p>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

function IndustryExposureCard({ risk }: { risk: PortfolioRisk }) {
  const money = useMoney();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exposure by industry</CardTitle>
        <CardDescription>Share of your priced value in each industry. Several holdings in one industry tend to move together.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {risk.industries.map((row) => (
            <li key={row.industry} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
                <span className="font-medium">{row.industry}</span>
                <span className="tabular-nums">
                  {formatPercent(row.percent)}
                  <span className="ml-2 text-muted-foreground">{money.format(row.marketValue)}</span>
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${row.industry}: ${formatPercent(row.percent)}`}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, Number(row.percent)))}%`,
                    backgroundColor: row.industry === UNCLASSIFIED ? OTHER_COLOR : BAR_COLOR,
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{list(row.symbols)}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** HHI on its full 0–10,000 scale, with what each level means. */
function ConcentrationCard({ concentration }: { concentration: PortfolioRisk["concentration"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          Concentration (HHI)
          <InfoTip label="HHI" hi={GLOSSARY_HI.hhi}>{GLOSSARY.hhi}</InfoTip>
        </CardTitle>
        <CardDescription>How much of your money sits in a few stocks. Lower is more spread out.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center gap-6">
        {concentration ? (
          <>
            <LevelGauge
              value={concentration.hhi}
              max={10_000}
              level={concentration.level}
              label={`Concentration ${concentration.hhi.toLocaleString("en-US")} of 10,000, ${concentration.level}`}
              className="max-w-72"
            >
              <span className="text-3xl leading-none font-semibold tracking-tight">
                {concentration.hhi.toLocaleString("en-US")}
              </span>
              <span
                className={cn(
                  "mt-2 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
                  LEVEL_STYLES[concentration.level],
                )}
              >
                {concentration.level}
              </span>
            </LevelGauge>
            <p className="text-center text-sm">
              Your mix behaves like about <strong>{concentration.effectiveHoldings}</strong> equal-sized holdings.
            </p>
            <ul className="grid grid-cols-3 gap-2 text-center text-xs">
              {LEVEL_RANGES.map(({ level, range }) => (
                <li
                  key={level}
                  aria-current={level === concentration.level ? "true" : undefined}
                  className={cn(
                    "rounded-xl px-2 py-2.5 ring-1 ring-border",
                    level === concentration.level ? LEVEL_STYLES[level] : "text-muted-foreground",
                  )}
                >
                  <span className="block font-semibold capitalize">{level}</span>
                  <span className="mt-0.5 block">{range}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">Needs at least one live price.</p>
        )}
      </CardContent>
    </Card>
  );
}

function RiskContent({ risk }: { risk: PortfolioRisk }) {
  // Risk amounts come back in USD (each holding converted first).
  const money = useMoney();

  if (risk.coverage.holdingsCount === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
            <Gauge className="size-5 text-primary" aria-hidden />
          </div>
          <p className="mt-4 font-medium">No holdings to analyse</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Add a buy transaction to see concentration, industry exposure and market sensitivity here.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (risk.coverage.pricedCount === 0) {
    return (
      <div className="space-y-4">
        <CoverageNotice risk={risk} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Risk figures need live prices, and none are available right now. Try again in a few minutes.
          </CardContent>
        </Card>
      </div>
    );
  }

  const { largestHolding, concentration, beta, marketDrop } = risk;
  const betaNumber = beta ? Number(beta.value) : null;

  return (
    <div className="space-y-4">
      <CoverageNotice risk={risk} />
      {risk.stale && <StaleNotice>Some industry or beta data is from an older saved copy.</StaleNotice>}

      <section className="stat-grid" aria-label="Risk figures">
        <RiskStat
          label="Largest holding"
          value={largestHolding ? formatPercent(largestHolding.percent) : "—"}
          badge={largestHolding && <span className="text-base font-medium text-muted-foreground">{largestHolding.symbol}</span>}
          explanation={
            largestHolding
              ? `If ${largestHolding.symbol} falls ${Math.abs(Number(largestHolding.dropPercent))}%, your portfolio falls about ${formatPercent(Math.abs(Number(largestHolding.portfolioChangePercent)))}.`
              : "—"
          }
        />
        <RiskStat
          label="Portfolio beta (estimate)"
          tip={["Beta", GLOSSARY.beta, GLOSSARY_HI.beta]}
          value={beta ? beta.value : "—"}
          explanation={
            betaNumber !== null
              ? `Estimate: when the US market moves 1%, these holdings have tended to move about ${Math.abs(betaNumber).toFixed(2)}%${betaNumber < 0 ? " in the opposite direction" : ""}.`
              : "No beta is available for your priced holdings, so this can’t be estimated."
          }
        />
        <RiskStat
          label="If the market falls 10% (estimate)"
          value={
            marketDrop ? (
              <span className={cn("flex min-w-0", Number(marketDrop.estimatedChangeValue) < 0 ? "text-loss" : "text-gain")}>
                <Money value={marketDrop.estimatedChangeValue} options={{ signed: true }} />
              </span>
            ) : (
              "—"
            )
          }
          explanation={
            marketDrop
              ? `Estimate: about ${formatSignedPercent(marketDrop.estimatedChangePercent)} on ${money.format(marketDrop.coveredValue)} of holdings, from beta × the market move. Real losses can differ.`
              : "Needs a beta for at least one holding."
          }
        />
      </section>

      <section className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <ConcentrationCard concentration={concentration} />
        <IndustryExposureCard risk={risk} />
      </section>

      <p className="flex gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Based on live prices and Finnhub company data (beta is measured against the S&amp;P 500). There is no volatility
          figure because price history isn&apos;t available. Indian stocks have no industry or beta yet. Estimates, not
          investment advice.
          {risk.currencyNote && ` ${risk.currencyNote}`}
        </span>
      </p>
    </div>
  );
}

export function RiskPanel({ active }: { active: boolean }) {
  const risk = usePortfolioRisk(active);

  if (risk.isPending) {
    return (
      <div className="space-y-4" aria-busy>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  if (risk.isError) {
    return (
      <Card>
        <CardContent>
          <QueryError error={risk.error} onRetry={() => risk.refetch()} retrying={risk.isFetching} />
        </CardContent>
      </Card>
    );
  }

  return <RiskContent risk={risk.data} />;
}
