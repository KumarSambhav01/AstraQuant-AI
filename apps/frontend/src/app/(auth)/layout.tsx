import { Suspense, type ReactNode } from "react";
import { BarChart3, BriefcaseBusiness, ShieldCheck, Sparkles } from "lucide-react";

import { AuthChart } from "@/components/auth/auth-chart";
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
    text: "Short-lived access tokens, with your session in a protected cookie.",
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
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 animate-drift opacity-70 motion-reduce:animate-none"
        style={{
          background:
            "radial-gradient(30% 35% at 70% 40%, oklch(0.6 0.17 256 / 35%), transparent 70%), radial-gradient(25% 30% at 20% 70%, oklch(0.45 0.16 285 / 45%), transparent 70%)",
        }}
      />
      <AuthChart id="panel" className="absolute inset-x-0 bottom-32 h-52 opacity-90" />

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
        <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <BrandPanel />

          <main className="relative flex flex-col bg-[radial-gradient(80%_60%_at_100%_0%,var(--brand-soft),transparent)] px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8">
            <div className="flex items-center justify-between lg:justify-end">
              <div className="flex items-center gap-2 lg:hidden">
                <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Sparkles className="size-4" aria-hidden />
                </div>
                <span className="text-sm font-semibold tracking-tight">
                  AstraQuant AI
                </span>
              </div>
              <ThemeToggle />
            </div>

            {/* Phones and tablets: a compact brand strip with the animated chart. */}
            <div className="relative mt-4 h-28 overflow-hidden rounded-3xl bg-brand-deep px-5 py-4 text-white lg:hidden">
              <p className="relative z-[1] max-w-[14rem] text-sm font-medium">
                Research markets and manage investments in one workspace.
              </p>
              <AuthChart id="strip" className="absolute inset-x-0 -bottom-2 h-16" />
            </div>

            <div className="flex flex-1 items-center justify-center py-8 lg:py-10">
              <div className="glow w-full max-w-sm animate-enter rounded-3xl border bg-card p-6 sm:p-8">
                {children}
              </div>
            </div>
          </main>
        </div>
      </GuestGuard>
    </Suspense>
  );
}
