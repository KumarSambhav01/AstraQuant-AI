"use client";

import Link from "next/link";

import { Money, PriceWithOriginal } from "@/components/common/amount";
import { InfoTip } from "@/components/common/info-tip";
import { SymbolBadge } from "@/components/common/symbol-badge";
import { PnlValue } from "@/components/portfolio/pnl-value";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROUTES } from "@/constants/routes";
import { formatPercent, formatQuantity } from "@/lib/format";
import type { Holding } from "@/types/portfolio";

interface HoldingsTableProps {
  holdings: Holding[];
  /** Swatch colour per symbol, matching the allocation donut. */
  colorBySymbol: Map<string, string>;
}

/**
 * Amounts are shown in the display currency; per-share prices also show the
 * stock's own currency when it differs. "—" for values the backend couldn't price.
 */
export function HoldingsTable({ holdings, colorBySymbol }: HoldingsTableProps) {
  return (
    <Table cards="wide">
      <TableHeader>
        <TableRow>
          {/* Most important first: what it is, what it's worth, how it's doing, its share. */}
          <TableHead className="pl-4">Symbol</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="text-right">
            <span className="inline-flex items-center gap-1">
              Unrealised P/L <InfoTip label="Unrealised P/L" hi={GLOSSARY_HI.unrealisedPnl}>{GLOSSARY.unrealisedPnl}</InfoTip>
            </span>
          </TableHead>
          <TableHead className="text-right">
            <span className="inline-flex items-center gap-1">
              Allocation <InfoTip label="Allocation" hi={GLOSSARY_HI.allocation}>{GLOSSARY.allocation}</InfoTip>
            </span>
          </TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="pr-4 text-right">
            <span className="inline-flex items-center gap-1">
              Avg cost <InfoTip label="Average cost" hi={GLOSSARY_HI.averageCost}>{GLOSSARY.averageCost}</InfoTip>
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {holdings.map((holding) => {
          const color = colorBySymbol.get(holding.symbol);

          return (
            <TableRow key={holding.symbol}>
              <TableCell className="pl-4">
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-6 w-1 shrink-0 rounded-full"
                    style={{ background: color ?? "transparent" }}
                    aria-hidden
                  />
                  <SymbolBadge symbol={holding.symbol} />
                  <Link
                    href={ROUTES.stock(holding.symbol)}
                    className="inline-flex min-h-11 items-center font-semibold break-all underline-offset-4 transition-colors hover:text-primary hover:underline md:min-h-0"
                  >
                    {holding.symbol}
                  </Link>
                  {holding.currency !== "USD" && (
                    <span className="rounded bg-muted px-1 text-[10px] font-medium text-muted-foreground">
                      {holding.currency}
                    </span>
                  )}
                </span>
              </TableCell>
              <TableCell data-label="Value" className="text-right font-semibold">
                <Money value={holding.marketValue} from={holding.currency} />
              </TableCell>
              <TableCell data-label="Unrealised P/L" className="text-right">
                <PnlValue
                  amount={holding.unrealizedPnl}
                  currency={holding.currency}
                  percent={holding.unrealizedPnlPercent}
                  className="justify-end"
                />
              </TableCell>
              <TableCell data-label="Allocation" className="text-right tabular-nums">
                {holding.allocationPercent === null ? (
                  "—"
                ) : (
                  <span className="inline-flex items-center justify-end gap-2.5">
                    <span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Number(holding.allocationPercent))}%`,
                          background: color ?? "var(--series-other)",
                        }}
                      />
                    </span>
                    <span className="min-w-14">{formatPercent(holding.allocationPercent)}</span>
                  </span>
                )}
              </TableCell>
              <TableCell data-label="Price" className="text-right">
                <PriceWithOriginal value={holding.price} currency={holding.currency} />
              </TableCell>
              <TableCell data-label="Quantity" className="text-right tabular-nums">
                {formatQuantity(holding.quantity)}
              </TableCell>
              <TableCell data-label="Avg cost" className="pr-4 text-right">
                <PriceWithOriginal value={holding.averageCost} currency={holding.currency} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
