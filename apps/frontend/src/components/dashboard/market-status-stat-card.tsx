"use client";

import { BarChart3 } from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";
import { QuoteChange } from "@/components/markets/quote-change";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useMarketOverview } from "@/hooks/use-markets";
import { cn } from "@/lib/utils";

const SESSION_LABELS: Record<string, string> = {
  "pre-market": "Pre-market",
  regular: "Open",
  "post-market": "After hours",
};

/** US market open/closed plus SPY's day change, from the shared markets overview. */
export function MarketStatusStatCard() {
  const overview = useMarketOverview();

  if (overview.isPending) {
    return (
      <StatCard
        title="Market Status"
        value={<Skeleton className="h-8 w-24" />}
        description="Loading…"
        icon={BarChart3}
        href={ROUTES.markets}
      />
    );
  }

  if (overview.isError) {
    return (
      <StatCard
        title="Market Status"
        value="—"
        description="Couldn't load market status"
        icon={BarChart3}
        href={ROUTES.markets}
      />
    );
  }

  const { status, etfs } = overview.data;
  const spy = etfs.find((etf) => etf.symbol === "SPY");
  const label = !status
    ? "Unknown"
    : status.isOpen
      ? (SESSION_LABELS[status.session ?? "regular"] ?? "Open")
      : status.holiday
        ? `Closed · ${status.holiday}`
        : "Closed";

  return (
    <StatCard
      title="Market Status"
      value={
        <span className="inline-flex items-center gap-2">
          <span
            className={cn(
              "size-2.5 rounded-full",
              status?.isOpen ? "bg-primary motion-safe:animate-pulse" : "bg-muted-foreground/60",
            )}
            aria-hidden
          />
          <span className="truncate">{label}</span>
        </span>
      }
      description={
        <span className="inline-flex flex-wrap items-center gap-1">
          US market · SPY
          {spy ? (
            <QuoteChange
              change={spy.change}
              changePercent={spy.changePercent}
              currency={spy.currency}
              className="text-xs"
            />
          ) : (
            " —"
          )}
          {status?.isOpen === false && <span>(last trading day)</span>}
        </span>
      }
      icon={BarChart3}
      href={ROUTES.markets}
    />
  );
}
