import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { SpotIllustration } from "@/components/common/illustration";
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
 * Shared empty state: a small illustration around the icon, a short title,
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
      <SpotIllustration icon={Icon} compact={compact} className="mb-4" />

      <p className="font-semibold tracking-tight">{title}</p>

      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}

      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
