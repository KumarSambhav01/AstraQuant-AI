import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StatCardProps {
  title: string;
  value?: ReactNode;
  description: ReactNode;
  icon: LucideIcon;
  /** Marks a card whose feature isn't built yet. */
  comingSoon?: boolean;
}

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  comingSoon = false,
}: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>

        <Icon className="size-4 text-muted-foreground" />
      </CardHeader>

      <CardContent>
        {comingSoon ? (
          <div className="text-sm font-medium tracking-wider text-muted-foreground uppercase">
            Coming soon
          </div>
        ) : (
          <div className="text-2xl font-semibold tracking-tight">
            {value}
          </div>
        )}

        <div className="mt-1 text-xs text-muted-foreground">
          {description}
        </div>
      </CardContent>
    </Card>
  );
}
