"use client";

import { TrendingUp } from "lucide-react";

import { CountUp } from "@/components/common/count-up";
import { StatCard } from "@/components/dashboard/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useWatchlist } from "@/hooks/use-stocks";

export function WatchlistStatCard() {
  const watchlist = useWatchlist();

  if (watchlist.isPending) {
    return (
      <StatCard
        title="Watchlist"
        value={<Skeleton className="h-8 w-10" />}
        description="Loading…"
        icon={TrendingUp}
      />
    );
  }

  if (watchlist.isError) {
    return (
      <StatCard
        title="Watchlist"
        value="—"
        description="Couldn't load your watchlist"
        icon={TrendingUp}
      />
    );
  }

  const count = watchlist.data.length;

  return (
    <StatCard
      title="Watchlist"
      value={<CountUp value={count} format={(n) => String(Math.round(n))} />}
      description={
        count === 0
          ? "No tracked companies yet"
          : `${count === 1 ? "company" : "companies"} tracked`
      }
      icon={TrendingUp}
    />
  );
}
