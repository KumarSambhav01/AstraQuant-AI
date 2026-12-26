import { Clock } from "lucide-react";

import { StaleNotice } from "@/components/markets/stale-notice";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MarketStatus } from "@/types/markets";

const SESSION_LABELS: Record<string, string> = {
  "pre-market": "Pre-market",
  regular: "Regular session",
  "post-market": "After hours",
};

export function MarketStatusCard({ status }: { status: MarketStatus | null }) {
  if (!status) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 py-1">
          <span className="size-2.5 rounded-full bg-muted-foreground/40" aria-hidden />
          <div>
            <p className="font-medium">US market status unavailable</p>
            <p className="text-sm text-muted-foreground">—</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const session = status.session ? (SESSION_LABELS[status.session] ?? status.session) : null;

  return (
    <Card>
      <CardContent className="flex flex-col gap-2 py-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="relative flex size-2.5" aria-hidden>
            {status.isOpen && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />
            )}
            <span
              className={cn(
                "relative inline-flex size-2.5 rounded-full",
                status.isOpen ? "bg-emerald-500" : "bg-muted-foreground/60",
              )}
            />
          </span>
          <div>
            <p className="font-medium">
              US market is {status.isOpen ? "open" : "closed"}
              {session && <span className="text-muted-foreground"> · {session}</span>}
            </p>
            {status.holiday && (
              <p className="text-sm text-muted-foreground">Holiday: {status.holiday}</p>
            )}
          </div>
        </div>
        <div className="space-y-1 text-xs text-muted-foreground sm:text-right">
          <p className="flex items-center gap-1 sm:justify-end">
            <Clock className="size-3.5" aria-hidden />
            {status.asOf ? `As of ${formatDateTime(status.asOf)}` : "—"}
            {status.timezone && ` · Exchange time zone ${status.timezone}`}
          </p>
          {status.stale && <StaleNotice />}
        </div>
      </CardContent>
    </Card>
  );
}
