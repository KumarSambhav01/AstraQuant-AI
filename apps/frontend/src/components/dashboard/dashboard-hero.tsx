"use client";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Minus,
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

/** White-on-blue chips: 44 px tall, readable in both themes. */
const chip =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-medium text-white ring-1 ring-white/15 transition-[background-color,transform] duration-150 hover:bg-white/20 active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none";

function QuickActions() {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
      {ACTIONS.map(({ label, href, icon: Icon }) => (
        <Link key={label} href={href} className={cn(chip, "justify-start")}>
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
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
          <p className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Start your portfolio</p>
          <p className="mt-2 max-w-md text-sm text-white/85">
            Record a trade to see your value, profit and loss and allocation here, updated every minute.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={ROUTES.portfolio} className={cn(chip, "bg-white text-primary hover:bg-white/90 dark:text-brand-deep")}>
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
  const sign = Math.sign(Number(totals.totalPnl));
  const PnlIcon = sign > 0 ? ArrowUpRight : sign < 0 ? ArrowDownRight : Minus;

  return (
    <div className="space-y-4">
      <div className="@container min-w-0">
        <p className="text-xs font-medium tracking-wider text-white/80 uppercase">Portfolio value</p>
        {/* Sized to the hero's width; one line even for ₹99,99,99,999.99. */}
        <p className="mt-1 text-[clamp(1.75rem,10cqi,3rem)] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
          <CountUp value={Number(totals.currentValue)} format={(amount) => money.format(amount)} />
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span
          className={cn(
            "inline-flex max-w-full min-w-0 items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold tabular-nums ring-1 ring-white/15",
            sign > 0 && "text-on-brand-gain",
            sign < 0 && "text-on-brand-loss",
          )}
        >
          <PnlIcon className="size-4 shrink-0" aria-hidden />
          <Money value={totals.totalPnl} options={{ signed: true }} />
          <span className="whitespace-nowrap">({formatSignedPercent(totals.totalReturnPercent)})</span>
        </span>
        <span className="text-white/80">
          total P/L · {holdingsCount} {holdingsCount === 1 ? "holding" : "holdings"}
          {!pricesComplete && " · some prices missing"}
        </span>
      </div>

      <AllocationBar summary={summary} />
    </div>
  );
}

/**
 * Dashboard hero: greeting, portfolio value, total P/L, allocation and quick
 * actions on a deep-blue surface with a slow drifting gradient (transform only,
 * paused by reduced motion).
 */
export function DashboardHero() {
  const name = useAuthStore((state) => state.user?.name ?? "");
  const firstName = name.trim().split(/\s+/)[0];

  return (
    <section
      aria-labelledby="dashboard-hero-title"
      className="glow relative isolate animate-enter overflow-hidden rounded-3xl bg-primary text-white dark:bg-brand-deep"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-1/2 -z-10 animate-drift will-change-transform motion-reduce:animate-none"
        style={{
          background:
            "radial-gradient(35% 40% at 70% 30%, oklch(0.62 0.17 256 / 45%), transparent 70%)," +
            "radial-gradient(30% 35% at 85% 20%, color-mix(in oklch, var(--highlight) 22%, transparent), transparent 70%)," +
            "radial-gradient(40% 45% at 25% 80%, oklch(0.35 0.16 285 / 55%), transparent 70%)",
        }}
      />
      {/* Fine grid texture for depth. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />

      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-10 lg:p-8">
        <div className="min-w-0 space-y-5">
          <h1 id="dashboard-hero-title" className="text-base font-medium text-white/90">
            {greeting(new Date().getHours())}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <PortfolioFigures />
        </div>

        <QuickActions />
      </div>
    </section>
  );
}
