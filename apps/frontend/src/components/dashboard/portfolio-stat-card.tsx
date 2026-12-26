"use client";

import { BriefcaseBusiness } from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";
import { PnlValue } from "@/components/portfolio/pnl-value";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortfolioSummary } from "@/hooks/use-portfolio";
import { formatMoney } from "@/lib/format";

export function PortfolioStatCard() {
  const portfolio = usePortfolioSummary();

  if (portfolio.isPending) {
    return (
      <StatCard
        title="Portfolio Value"
        value={<Skeleton className="h-8 w-28" />}
        description="Loading…"
        icon={BriefcaseBusiness}
      />
    );
  }

  if (portfolio.isError) {
    return (
      <StatCard
        title="Portfolio Value"
        value="—"
        description="Couldn't load your portfolio"
        icon={BriefcaseBusiness}
      />
    );
  }

  const { totals, holdingsCount, pricesComplete } = portfolio.data;

  if (holdingsCount === 0) {
    return (
      <StatCard
        title="Portfolio Value"
        value={formatMoney(totals.currentValue)}
        description="No open positions yet"
        icon={BriefcaseBusiness}
      />
    );
  }

  return (
    <StatCard
      title="Portfolio Value"
      value={<span className="tabular-nums">{formatMoney(totals.currentValue)}</span>}
      description={
        <>
          <PnlValue amount={totals.totalPnl} percent={totals.totalReturnPercent} /> total P/L ·{" "}
          {holdingsCount} {holdingsCount === 1 ? "holding" : "holdings"}
          {!pricesComplete && " · some prices missing"}
        </>
      }
      icon={BriefcaseBusiness}
    />
  );
}
