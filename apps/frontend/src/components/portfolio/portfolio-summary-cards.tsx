"use client";

import type { ReactNode } from "react";

import { InfoTip } from "@/components/common/info-tip";
import { PnlValue } from "@/components/portfolio/pnl-value";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/common/amount";
import { useMoney } from "@/hooks/use-money";
import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PortfolioTotals } from "@/types/portfolio";

interface SummaryTileProps {
  title: string;
  hint: string;
  /** Plain-words "?" explanation. */
  tip?: string;
  tipHi?: string;
  /** Tints the tile by the sign of this amount. */
  signed?: string;
  children: ReactNode;
}

function SummaryTile({ title, hint, tip, tipHi, signed, children }: SummaryTileProps) {
  const sign = signed === undefined ? 0 : Math.sign(Number(signed));

  return (
    <Card
      size="sm"
      className={cn(
        "justify-between",
        sign > 0 && "bg-linear-to-b from-gain/12 to-transparent to-70%",
        sign < 0 && "bg-linear-to-b from-loss/12 to-transparent to-70%",
      )}
    >
      <CardHeader>
        <CardTitle className="eyebrow flex items-center gap-1 text-xs!">
          {title}
          {tip && <InfoTip label={title} hi={tipHi}>{tip}</InfoTip>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Sized to the card's width (container units); amounts switch to a short form if still too wide. */}
        <div className="flex min-w-0 text-number font-semibold tracking-tight tabular-nums">{children}</div>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

const GRID = "stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3";

export function PortfolioSummaryCardsSkeleton() {
  return (
    <section className={GRID} aria-busy>
      {Array.from({ length: 6 }, (_, index) => (
        <Card key={index} size="sm">
          <CardContent className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-3 w-28" />
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

/**
 * The six headline figures, as the backend computed them in USD (every
 * holding converted first), shown in the display currency.
 */
export function PortfolioSummaryCards({ totals }: { totals: PortfolioTotals }) {
  const money = useMoney();
  const returnSign = Math.sign(Number(totals.totalReturnPercent));

  return (
    <section className={GRID} aria-label="Portfolio totals">
      <SummaryTile title="Invested" hint="Cost basis of open positions">
        <Money value={totals.investedAmount} />
      </SummaryTile>

      <SummaryTile title="Current value" hint="Open positions at current prices">
        <Money value={totals.currentValue} />
      </SummaryTile>

      <SummaryTile title="Unrealised P/L" signed={totals.unrealizedPnl} hint="On positions you still hold" tip={GLOSSARY.unrealisedPnl} tipHi={GLOSSARY_HI.unrealisedPnl}>
        <PnlValue amount={totals.unrealizedPnl} />
      </SummaryTile>

      <SummaryTile title="Realised P/L" signed={totals.realizedPnl} hint="Locked in by sells" tip={GLOSSARY.realisedPnl} tipHi={GLOSSARY_HI.realisedPnl}>
        <PnlValue amount={totals.realizedPnl} />
      </SummaryTile>

      <SummaryTile title="Total P/L" signed={totals.totalPnl} hint="Realised plus unrealised">
        <PnlValue amount={totals.totalPnl} />
      </SummaryTile>

      <SummaryTile
        title="Return"
        signed={totals.totalReturnPercent}
        hint={`On ${money.format(totals.capitalDeployed)} deployed in total`}
      >
        <span
          className={cn(
            "whitespace-nowrap",
            returnSign > 0 && "text-gain",
            returnSign < 0 && "text-loss",
            returnSign === 0 && "text-muted-foreground",
          )}
        >
          {formatSignedPercent(totals.totalReturnPercent)}
        </span>
      </SummaryTile>
    </section>
  );
}
