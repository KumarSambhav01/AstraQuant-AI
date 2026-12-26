import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { InfoTip } from "@/components/common/info-tip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StatCardProps {
  title: string;
  value?: ReactNode;
  description: ReactNode;
  icon: LucideIcon;
  /** Makes the whole card a link (e.g. Market Status → /markets). */
  href?: string;
  /** Plain-words explanation shown behind a "?" next to the title. */
  tip?: string;
}

export function StatCard({ title, value, description, icon: Icon, href, tip }: StatCardProps) {
  const card = (
    <Card className="interactive-card h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
          {title}
          {tip && <InfoTip label={title}>{tip}</InfoTip>}
        </CardTitle>

        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
      </CardHeader>

      <CardContent>
        <div className="text-2xl font-semibold tracking-tight">{value}</div>

        <div className="mt-1 text-xs text-muted-foreground">{description}</div>
      </CardContent>
    </Card>
  );

  if (!href) return card;

  return (
    <Link
      href={href}
      className="block h-full rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {card}
    </Link>
  );
}
