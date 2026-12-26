import { Suspense, type ReactNode } from "react";
import { BarChart3, BriefcaseBusiness, ShieldCheck, Sparkles } from "lucide-react";

import { FullScreenLoader } from "@/components/auth/full-screen-loader";
import { GuestGuard } from "@/components/auth/guest-guard";
import { ThemeToggle } from "@/components/common/theme-toggle";

const highlights = [
  {
    icon: BarChart3,
    title: "Market data",
    text: "Quotes and market movement for the companies you follow.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Portfolio tracking",
    text: "Holdings and P/L calculated with exact decimal arithmetic.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by default",
    text: "Short-lived access tokens with rotating refresh sessions.",
  },
];

function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-brand-deep text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
      {/* Decorative background: glow + market-style line, no real data. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -left-24 size-[28rem] rounded-full bg-highlight/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -bottom-40 size-[30rem] rounded-full bg-[oklch(0.6_0.17_256)]/30 blur-3xl"
      />
      <svg
        aria-hidden
        viewBox="0 0 600 200"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-28 h-48 w-full opacity-60"
      >
        <defs>
          <linearGradient id="auth-line-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--highlight)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--highlight)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 160 L50 150 L90 158 L140 120 L190 130 L240 95 L290 110 L340 70 L390 85 L440 50 L490 62 L540 30 L600 40 L600 200 L0 200 Z"
          fill="url(#auth-line-fill)"
        />
        <path
          d="M0 160 L50 150 L90 158 L140 120 L190 130 L240 95 L290 110 L340 70 L390 85 L440 50 L490 62 L540 30 L600 40"
          fill="none"
          stroke="var(--highlight)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="relative flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
          <Sparkles className="size-5" aria-hidden />
        </div>
        <div>
          <p className="font-semibold tracking-tight">AstraQuant AI</p>
          <p className="text-xs text-white/75">Financial Intelligence Platform</p>
        </div>
      </div>

      <div className="relative max-w-md space-y-8">
        <h2 className="text-3xl leading-tight font-semibold tracking-tight">
          Research markets and manage investments in one workspace.
        </h2>

        <ul className="space-y-5">
          {highlights.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                <Icon className="size-4 text-highlight" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="text-sm text-white/75">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-white/70">
        Information only. Not investment advice.
      </p>
    </aside>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<FullScreenLoader label="Loading" />}>
      <GuestGuard>
        <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <BrandPanel />

          <main className="relative flex flex-col bg-[radial-gradient(80%_60%_at_100%_0%,var(--brand-soft),transparent)] px-4 py-6 sm:px-8">
            <div className="flex items-center justify-between lg:justify-end">
              <div className="flex items-center gap-2 lg:hidden">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Sparkles className="size-4" />
                </div>
                <span className="text-sm font-semibold tracking-tight">
                  AstraQuant AI
                </span>
              </div>
              <ThemeToggle />
            </div>

            <div className="flex flex-1 items-center justify-center py-10">
              <div className="w-full max-w-sm animate-enter rounded-2xl border bg-card p-6 shadow-lg shadow-primary/5 sm:p-8">
                {children}
              </div>
            </div>
          </main>
        </div>
      </GuestGuard>
    </Suspense>
  );
}
