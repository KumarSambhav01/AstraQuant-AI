import { Sparkles } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

/**
 * Brand banner: deep-blue gradient (theme `--primary`) with an amber accent.
 * Text is primary-foreground on primary, which meets AA in both themes.
 */
export function WelcomeCard() {
  return (
    <Card className="overflow-hidden bg-primary text-primary-foreground ring-0">
      <CardContent className="relative p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_140%_at_100%_0%,color-mix(in_oklch,var(--highlight)_28%,transparent)_0%,transparent_45%),linear-gradient(135deg,transparent_40%,color-mix(in_oklch,var(--primary-foreground)_10%,transparent))]"
        />

        <div className="relative">
          <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-highlight text-highlight-foreground shadow-sm">
            <Sparkles className="size-5" aria-hidden />
          </div>

          <p className="text-sm font-medium opacity-90">Welcome to AstraQuant AI</p>

          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Your financial intelligence, amplified.</h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 opacity-90">
            Research markets, understand companies, monitor your portfolio, and use AI to turn financial
            information into actionable insights.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
