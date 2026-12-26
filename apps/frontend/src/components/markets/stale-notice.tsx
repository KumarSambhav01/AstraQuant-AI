import type { ReactNode } from "react";
import { History } from "lucide-react";

/** Shown when the provider rate-limited us and the data is the last known copy. */
export function StaleNotice({ children }: { children?: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
      <History className="size-3.5 shrink-0" aria-hidden />
      {children ?? "Showing last known data: the market data provider is busy."}
    </p>
  );
}
