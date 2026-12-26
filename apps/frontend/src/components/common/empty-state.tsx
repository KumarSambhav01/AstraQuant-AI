import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  /** Usually one primary button or link, optionally a secondary one. */
  action?: ReactNode;
  className?: string;
  /** Tighter spacing for use inside a small card. */
  compact?: boolean;
}

/**
 * Shared empty state: an icon on a soft brand tile with rings, a short title,
 * one sentence on what to do next and the action that does it.
 */
export function EmptyState({ icon: Icon, title, description, action, className, compact = false }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center",
        compact ? "px-4 py-6" : "px-6 py-10 sm:py-14",
        className,
      )}
    >
      <div className="relative mb-4">
        <span
          aria-hidden
          className="absolute inset-0 -m-3 rounded-[1.4rem] bg-primary/5 ring-1 ring-primary/10"
        />
        <div className="relative flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
          <Icon className="size-5" aria-hidden />
        </div>
      </div>

      <p className="font-semibold tracking-tight">{title}</p>

      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}

      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
