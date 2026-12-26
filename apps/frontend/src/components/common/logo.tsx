import Link from "next/link";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

interface LogoProps {
  /** Mark only. */
  collapsed?: boolean;
  /** Mark only below 1024 px (tablet sidebar), name from 1024 px. */
  responsive?: boolean;
}

export function Logo({ collapsed = false, responsive = false }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="AstraQuant AI home"
      className="flex min-h-11 items-center gap-3 overflow-hidden rounded-xl px-2 py-1.5 transition-colors hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="glow relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary to-[oklch(0.55_0.18_275)] text-primary-foreground dark:to-[oklch(0.62_0.16_275)]">
        <Sparkles className="size-5" aria-hidden />
        <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-highlight ring-2 ring-card" />
      </div>

      {!collapsed && (
        <div className={cn("min-w-0", responsive && "max-lg:hidden")}>
          <p className="truncate text-sm font-semibold tracking-tight">AstraQuant</p>
          <p className="truncate text-[11px] text-muted-foreground">AI Financial Intelligence</p>
        </div>
      )}
    </Link>
  );
}
