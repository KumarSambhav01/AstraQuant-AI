"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";

import { CountUp } from "@/components/common/count-up";
import { buildAllocation } from "@/components/portfolio/allocation";
import { ROUTES } from "@/constants/routes";
import { Money } from "@/components/common/amount";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMarketOverview } from "@/hooks/use-markets";
import { useMoney } from "@/hooks/use-money";
import { usePortfolioSummary } from "@/hooks/use-portfolio";
import { formatPercent, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth.store";
import type { PortfolioSummary } from "@/types/portfolio";

const ACTIONS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Add trade", href: ROUTES.portfolio, icon: Plus },
  { label: "Research", href: ROUTES.research, icon: Search },
  { label: "Ask Copilot", href: ROUTES.copilot, icon: Sparkles },
  { label: "Price alert", href: ROUTES.alerts, icon: Bell },
];

function greeting(hour: number): string {
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** White chips on the violet value card: 44 px tall, readable in both themes. */
const chip =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-medium text-white ring-1 ring-white/15 transition-[background-color,transform] duration-150 hover:bg-white/20 active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none";

const today = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });

/** Greeting, date and the four most used actions. */
export function DashboardHeader() {
  const name = useAuthStore((state) => state.user?.name ?? "");
  const firstName = name.trim().split(/\s+/)[0];
  const now = new Date();

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <h1 className="font-semibold tracking-tight">
          {greeting(now.getHours())}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{today.format(now)}</p>
      </div>

      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {ACTIONS.map(({ label, href, icon: Icon }, index) => (
          <Link
            key={label}
            href={href}
            className={cn(
              buttonVariants({ variant: index === 0 ? "default" : "outline", size: "lg" }),
              "justify-start rounded-xl px-3 pointer-coarse:h-11",
            )}
          >
            <Icon aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Stacked bar of the largest holdings (same colours as the portfolio donut) with a short legend. */
function AllocationBar({ summary }: { summary: PortfolioSummary }) {
  const { slices } = buildAllocation(summary.holdings);

  if (slices.length === 0) return null;

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Allocation: ${slices.map((slice) => `${slice.label} ${formatPercent(slice.percent)}`).join(", ")}`}
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-white/15"
      >
        {slices.map((slice) => (
          <span
            key={slice.key}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${slice.value}%`, background: slice.color }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/85">
        {slices.slice(0, 4).map((slice) => (
          <li key={slice.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full ring-1 ring-white/40" style={{ background: slice.color }} />
            <span className="font-medium">{slice.label}</span>
            <span className="tabular-nums text-white/75">{formatPercent(slice.percent)}</span>
          </li>
        ))}
        {slices.length > 4 && <li className="text-white/75">+{slices.length - 4} more</li>}
      </ul>
    </div>
  );
}

function PortfolioFigures() {
  const portfolio = usePortfolioSummary();
  const money = useMoney();

  if (portfolio.isPending) {
    return (
      <div className="space-y-3" aria-busy aria-label="Loading portfolio">
        <div className="h-3 w-28 animate-pulse rounded bg-white/20" />
        <div className="h-11 w-56 animate-pulse rounded-lg bg-white/20" />
        <div className="h-6 w-40 animate-pulse rounded-full bg-white/15" />
      </div>
    );
  }

  if (portfolio.isError) {
    return (
      <div className="space-y-3">
        <p className="text-xs font-medium tracking-wider text-white/80 uppercase">Portfolio value</p>
        <p className="text-lg font-semibold">We couldn&apos;t load your portfolio.</p>
        <button type="button" className={chip} onClick={() => portfolio.refetch()}>
          <RotateCw className="size-4" aria-hidden />
          Try again
        </button>
      </div>
    );
  }

  const summary = portfolio.data;

  // A useful hero for new users: what the card will show, and the two first steps.
  if (summary.holdingsCount === 0) {
    return (
      <div className="space-y-4">
        <div>
          <p className="text-xs font-medium tracking-wider text-white/80 uppercase">Portfolio value</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Start your portfolio</p>
          <p className="mt-2 max-w-md text-sm text-white/85">
            Record a trade to see your value, profit and loss and allocation here, updated every minute.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={ROUTES.portfolio} className={cn(chip, "bg-white text-brand-deep hover:bg-white/90")}>
            <BriefcaseBusiness className="size-4" aria-hidden />
            Add your first trade
          </Link>
          <Link href={ROUTES.watchlist} className={chip}>
            <Star className="size-4" aria-hidden />
            Build a watchlist
          </Link>
        </div>
      </div>
    );
  }

  const { totals, holdingsCount, pricesComplete } = summary;

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="@container min-w-0">
        <p className="flex items-center justify-between gap-2 text-xs font-medium tracking-wider text-white/80 uppercase">
          Portfolio value
          <Link
            href={ROUTES.portfolio}
            aria-label="Open portfolio"
            className="-my-2 inline-flex size-9 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20 focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none pointer-coarse:size-11"
          >
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </p>
        {/* Sized to the card's width; one line even for ₹99,99,99,999.99. */}
        <p className="mt-3 text-[clamp(1.75rem,10cqi,2.75rem)] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
          <CountUp value={Number(totals.currentValue)} format={(amount) => money.format(amount)} />
        </p>
        <p className="mt-2 text-sm text-white/80">
          {holdingsCount} {holdingsCount === 1 ? "holding" : "holdings"} · {money.format(totals.investedAmount)} invested
          {!pricesComplete && " · some prices missing"}
        </p>
      </div>

      <AllocationBar summary={summary} />
    </div>
  );
}

/** Headline tile: a tinted top edge and label, one figure, one plain-words line. */
function KpiTile({
  label,
  tone = "neutral",
  hint,
  href,
  children,
}: {
  label: string;
  tone?: "gain" | "loss" | "neutral";
  hint: ReactNode;
  href?: string;
  children: ReactNode;
}) {
  return (
    <Card
      className={cn(
        "relative justify-between",
        href && "interactive-card",
        tone === "gain" && "bg-linear-to-b from-gain/12 to-transparent to-70%",
        tone === "loss" && "bg-linear-to-b from-loss/12 to-transparent to-70%",
      )}
    >
      <CardHeader>
        <CardTitle className="eyebrow text-xs!">
          {href ? (
            <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
              {label}
            </Link>
          ) : (
            label
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex min-w-0 text-number font-semibold tracking-tight">{children}</div>
        <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
      </CardContent>
    </Card>
  );
}

const toneOf = (value: number): "gain" | "loss" | "neutral" => (value > 0 ? "gain" : value < 0 ? "loss" : "neutral");
const TONE_TEXT = { gain: "text-gain", loss: "text-loss", neutral: "text-foreground" } as const;

const SESSION_LABELS: Record<string, string> = {
  "pre-market": "Pre-market",
  regular: "Open",
  "post-market": "After hours",
};

/** US market open/closed plus SPY's day change; opens Markets. */
function MarketTile() {
  const overview = useMarketOverview();

  if (overview.isPending) {
    return (
      <KpiTile label="US market" hint="Loading…" href={ROUTES.markets}>
        <Skeleton className="h-8 w-24" />
      </KpiTile>
    );
  }

  if (overview.isError) {
    return (
      <KpiTile label="US market" hint="Couldn't load market status" href={ROUTES.markets}>
        —
      </KpiTile>
    );
  }

  const { status, etfs } = overview.data;
  const spy = etfs.find((etf) => etf.symbol === "SPY");
  const label = !status ? "Unknown" : status.isOpen ? (SESSION_LABELS[status.session ?? "regular"] ?? "Open") : "Closed";

  return (
    <KpiTile
      label="US market"
      href={ROUTES.markets}
      hint={
        <span className="flex flex-wrap items-center gap-x-1.5">
          S&amp;P 500 ETF
          {spy && spy.changePercent !== null ? (
            <span className={cn("font-medium", TONE_TEXT[toneOf(spy.changePercent)])}>
              {formatSignedPercent(spy.changePercent)}
            </span>
          ) : (
            "—"
          )}
          {status?.isOpen === false && <span>{status.holiday ? `· ${status.holiday}` : "last trading day"}</span>}
        </span>
      }
    >
      <span className="inline-flex items-center gap-2">
        <span
          className={cn("size-2.5 rounded-full", status?.isOpen ? "bg-gain motion-safe:animate-pulse" : "bg-muted-foreground/60")}
          aria-hidden
        />
        {label}
      </span>
    </KpiTile>
  );
}

function PnlTiles() {
  const portfolio = usePortfolioSummary();

  if (portfolio.isPending) {
    return (
      <>
        {["Total P/L", "Return"].map((label) => (
          <KpiTile key={label} label={label} hint="Loading…">
            <Skeleton className="h-8 w-28" />
          </KpiTile>
        ))}
      </>
    );
  }

  const empty = portfolio.isError || portfolio.data.holdingsCount === 0;
  const totals = portfolio.data?.totals;
  // Sold everything: the realised result still counts.
  const hasResult = totals !== undefined && (!empty || Number(totals.totalPnl) !== 0);

  if (!hasResult) {
    const hint = portfolio.isError ? "Not available right now" : "Appears after your first trade";

    return (
      <>
        <KpiTile label="Total P/L" hint={hint}>—</KpiTile>
        <KpiTile label="Return" hint={hint}>—</KpiTile>
      </>
    );
  }

  const tone = toneOf(Number(totals.totalPnl));

  return (
    <>
      <KpiTile
        label="Total P/L"
        tone={tone}
        hint="Realised plus unrealised"
      >
        <span className={cn("flex min-w-0", TONE_TEXT[tone])}>
          <Money value={totals.totalPnl} options={{ signed: true }} />
        </span>
      </KpiTile>
      <KpiTile
        label="Return"
        tone={toneOf(Number(totals.totalReturnPercent))}
        hint={
          <>
            On <Money value={totals.capitalDeployed} className="align-baseline" /> put in
          </>
        }
      >
        <span className={cn("whitespace-nowrap", TONE_TEXT[toneOf(Number(totals.totalReturnPercent))])}>
          {formatSignedPercent(totals.totalReturnPercent)}
        </span>
      </KpiTile>
    </>
  );
}

/**
 * Headline row: the violet value card (the one glowing surface on the page,
 * with a slow drifting light, still with reduced motion) and three tiles.
 */
export function DashboardHero() {
  return (
    <section
      aria-label="Portfolio at a glance"
      className="stagger grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-[minmax(0,2.1fr)_repeat(3,minmax(0,1fr))]"
    >
      <div className="glow relative isolate col-span-2 overflow-hidden rounded-2xl bg-brand-deep p-5 text-white md:col-span-3 xl:col-span-1">
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-1/2 -z-10 animate-drift will-change-transform motion-reduce:animate-none"
          style={{
            background:
              "radial-gradient(32% 38% at 72% 34%, oklch(0.6 0.24 300 / 50%), transparent 70%)," +
              "radial-gradient(26% 30% at 40% 74%, oklch(0.5 0.2 270 / 45%), transparent 70%)",
          }}
        />
        <PortfolioFigures />
      </div>

      <PnlTiles />
      <div className="col-span-2 grid md:col-span-1">
        <MarketTile />
      </div>
    </section>
  );
}
