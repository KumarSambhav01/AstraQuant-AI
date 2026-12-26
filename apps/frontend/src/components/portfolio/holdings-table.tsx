"use client";

import Link from "next/link";

import { InfoTip } from "@/components/common/info-tip";
import { PnlValue } from "@/components/portfolio/pnl-value";
import { GLOSSARY } from "@/lib/glossary";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROUTES } from "@/constants/routes";
import { useMoney } from "@/hooks/use-money";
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
  const money = useMoney();

  return (
    <Table className="min-w-[760px]">
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4">Symbol</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">
            <span className="inline-flex items-center gap-1">
              Avg cost <InfoTip label="Average cost">{GLOSSARY.averageCost}</InfoTip>
            </span>
          </TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="text-right">
            <span className="inline-flex items-center gap-1">
              Unrealised P/L <InfoTip label="Unrealised P/L">{GLOSSARY.unrealisedPnl}</InfoTip>
            </span>
          </TableHead>
          <TableHead className="pr-4 text-right">
            <span className="inline-flex items-center gap-1">
              Allocation <InfoTip label="Allocation">{GLOSSARY.allocation}</InfoTip>
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {holdings.map((holding) => {
          const color = colorBySymbol.get(holding.symbol);
          const unitPrice = (value: string | null) =>
            money.format(value, holding.currency, { precise: true, withOriginal: true });

          return (
            <TableRow key={holding.symbol}>
              <TableCell className="pl-4">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ background: color ?? "transparent" }}
                    aria-hidden
                  />
                  <Link
                    href={ROUTES.stock(holding.symbol)}
                    className="font-medium underline-offset-4 transition-colors hover:text-primary hover:underline"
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
              <TableCell className="text-right tabular-nums">
                {formatQuantity(holding.quantity)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{unitPrice(holding.averageCost)}</TableCell>
              <TableCell className="text-right tabular-nums">{unitPrice(holding.price)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {money.format(holding.marketValue, holding.currency)}
              </TableCell>
              <TableCell className="text-right">
                <PnlValue
                  amount={holding.unrealizedPnl}
                  currency={holding.currency}
                  percent={holding.unrealizedPnlPercent}
                  className="justify-end"
                />
              </TableCell>
              <TableCell className="pr-4 text-right tabular-nums">
                {holding.allocationPercent === null ? "—" : formatPercent(holding.allocationPercent)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
