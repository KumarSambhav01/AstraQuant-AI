"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
import { StaleNotice } from "@/components/markets/stale-notice";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useEarningsCalendar } from "@/hooks/use-markets";
import { useMoney } from "@/hooks/use-money";
import { formatDateOnly } from "@/lib/format";
import type { EarningsEvent, EarningsReason } from "@/types/markets";

const HOUR_LABELS: Record<string, string> = {
  bmo: "Before open",
  amc: "After close",
  dmh: "During hours",
};

const REASON_LABELS: Record<EarningsReason, string> = {
  "large-cap": "Large cap",
  holding: "Holding",
  watchlist: "Watchlist",
};

function groupByDate(items: EarningsEvent[]): [string, EarningsEvent[]][] {
  const groups = new Map<string, EarningsEvent[]>();

  for (const item of items) {
    groups.set(item.date, [...(groups.get(item.date) ?? []), item]);
  }

  return [...groups];
}

export function EarningsCalendarCard() {
  const earnings = useEarningsCalendar();
  // Finnhub's EPS and revenue estimates are USD.
  const money = useMoney();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Earnings calendar</CardTitle>
        <CardDescription>
          Next 14 days for 20 large US companies plus your holdings and watchlist.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {earnings.isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : earnings.isError ? (
          <QueryError error={earnings.error} onRetry={() => earnings.refetch()} retrying={earnings.isFetching} />
        ) : earnings.data.items.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <CalendarDays className="size-6 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-medium">No earnings scheduled</p>
            <p className="mt-1 text-sm text-muted-foreground">
              None of the {earnings.data.symbolsTracked} companies tracked reports between{" "}
              {formatDateOnly(earnings.data.from)} and {formatDateOnly(earnings.data.to)}.
            </p>
          </div>
        ) : (
          <ol className="space-y-4">
            {groupByDate(earnings.data.items).map(([date, items]) => (
              <li key={date}>
                <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {formatDateOnly(date)}
                </h3>
                <ul className="divide-y rounded-lg border">
                  {items.map((item) => (
                    <li
                      key={`${item.symbol}-${item.date}`}
                      className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <Link
                          href={ROUTES.researchCompany(item.symbol)}
                          className="font-medium hover:underline"
                        >
                          {item.symbol}
                        </Link>
                        <span className="ml-2 text-sm text-muted-foreground">{item.name ?? ""}</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {item.reasons.map((reason) => (
                            <Badge key={reason} variant={reason === "large-cap" ? "outline" : "secondary"}>
                              {REASON_LABELS[reason]}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <dl className="grid shrink-0 grid-cols-3 gap-3 text-xs sm:text-right">
                        <div>
                          <dt className="text-muted-foreground">Time</dt>
                          <dd>{item.hour ? HOUR_LABELS[item.hour] : "—"}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">EPS est.</dt>
                          <dd className="tabular-nums">{money.format(item.epsEstimate, "USD")}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Revenue est.</dt>
                          <dd className="tabular-nums">
                            {money.format(item.revenueEstimate, "USD", { compact: true })}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
        {earnings.data?.stale && <StaleNotice />}
      </CardContent>
    </Card>
  );
}
