"use client";

import Link from "next/link";
import { BriefcaseBusiness, FileText, Star } from "lucide-react";

import { Money } from "@/components/common/amount";
import { SymbolBadge } from "@/components/common/symbol-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useDocuments } from "@/hooks/use-documents";
import { usePortfolioSummary } from "@/hooks/use-portfolio";
import { useWatchlist } from "@/hooks/use-stocks";
import { formatPercent, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const TOP = 5;

const row =
  "flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-sm transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function Heading({ children }: { children: string }) {
  return <h3 className="eyebrow px-2 pb-2">{children}</h3>;
}

/** Wide screens: the user's own data the Copilot can read, beside the chat. */
export function CopilotContextPanel() {
  const portfolio = usePortfolioSummary();
  const watchlist = useWatchlist();
  const documents = useDocuments();
  const summary = portfolio.data;
  const holdings = [...(summary?.holdings ?? [])]
    .sort((a, b) => Number(b.allocationPercent ?? 0) - Number(a.allocationPercent ?? 0))
    .slice(0, TOP);
  const pnl = Number(summary?.totals.totalPnl ?? 0);
  const ready = documents.data?.filter((doc) => doc.status === "ready") ?? [];

  return (
    <aside aria-label="Your data" className="hidden w-72 shrink-0 space-y-6 overflow-y-auto border-l p-4 xl:block">
      <div>
        <h2 className="text-section font-semibold tracking-tight">What the Copilot can read</h2>
        <p className="mt-1 text-xs text-muted-foreground">It can look, but never trade or change anything.</p>
      </div>

      <section>
        <Heading>Portfolio</Heading>
        {portfolio.isPending ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : !summary || summary.holdingsCount === 0 ? (
          <Link href={ROUTES.portfolio} className={cn(row, "text-muted-foreground")}>
            <BriefcaseBusiness className="size-4" aria-hidden />
            {portfolio.isError ? "Not available right now" : "No trades yet. Add one"}
          </Link>
        ) : (
          <>
            <div className="mb-2 rounded-xl bg-muted/60 p-3 ring-1 ring-border">
              <p className="flex text-xl font-semibold tracking-tight">
                <Money value={summary.totals.currentValue} />
              </p>
              <p className={cn("mt-0.5 text-xs font-medium", pnl > 0 && "text-gain", pnl < 0 && "text-loss")}>
                {formatSignedPercent(summary.totals.totalReturnPercent)} total return
              </p>
            </div>
            <ul>
              {holdings.map((holding) => (
                <li key={holding.symbol}>
                  <Link href={ROUTES.stock(holding.symbol)} className={row}>
                    <SymbolBadge symbol={holding.symbol} className="size-6 rounded-md text-[9px]" />
                    <span className="min-w-0 flex-1 truncate font-medium">{holding.symbol}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {holding.allocationPercent === null ? "—" : formatPercent(holding.allocationPercent)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <Heading>Watchlist</Heading>
        <Link href={ROUTES.watchlist} className={cn(row, "h-auto items-start py-2")}>
          <Star className="mt-0.5 size-4 shrink-0 text-highlight-text" aria-hidden />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {watchlist.isPending
              ? "Loading…"
              : watchlist.isError
                ? "Not available right now"
                : watchlist.data.length === 0
                  ? "Empty. Add a stock"
                  : watchlist.data.map((item) => item.symbol).join(", ")}
          </span>
        </Link>
      </section>

      <section>
        <Heading>Documents</Heading>
        {ready.length === 0 ? (
          <Link href={ROUTES.documents} className={cn(row, "text-muted-foreground")}>
            <FileText className="size-4" aria-hidden />
            {documents.isPending ? "Loading…" : documents.isError ? "Not available right now" : "None yet. Upload a PDF"}
          </Link>
        ) : (
          <ul>
            {ready.slice(0, TOP).map((doc) => (
              <li key={doc.id}>
                <Link href={ROUTES.copilotForDocument(doc.id)} className={row} title={`Ask about ${doc.fileName}`}>
                  <FileText className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{doc.fileName}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
