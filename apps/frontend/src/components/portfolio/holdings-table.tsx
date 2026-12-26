import Link from "next/link";

import { PnlValue } from "@/components/portfolio/pnl-value";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROUTES } from "@/constants/routes";
import { formatMoney, formatPercent, formatQuantity } from "@/lib/format";
import type { Holding } from "@/types/portfolio";

interface HoldingsTableProps {
  holdings: Holding[];
  /** Swatch colour per symbol, matching the allocation donut. */
  colorBySymbol: Map<string, string>;
}

/** Shows "—" for values the backend couldn't price. */
const moneyOrDash = (value: string | null) => (value === null ? "—" : formatMoney(value));

export function HoldingsTable({ holdings, colorBySymbol }: HoldingsTableProps) {
  return (
    <Table className="min-w-[760px]">
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4">Symbol</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">Avg cost</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="text-right">Unrealised P/L</TableHead>
          <TableHead className="pr-4 text-right">Allocation</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {holdings.map((holding) => {
          const color = colorBySymbol.get(holding.symbol);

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
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {holding.symbol}
                  </Link>
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatQuantity(holding.quantity)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(holding.averageCost)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {moneyOrDash(holding.price)}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {moneyOrDash(holding.marketValue)}
              </TableCell>
              <TableCell className="text-right">
                <PnlValue
                  amount={holding.unrealizedPnl}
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
