"use client";

import Link from "next/link";
import { Bell, Check, ChevronRight, FileText, ListChecks, Sparkles, Star, Wallet, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUTES } from "@/constants/routes";
import { useConversations } from "@/hooks/use-copilot";
import { useDocuments } from "@/hooks/use-documents";
import { useAlerts } from "@/hooks/use-notifications";
import { usePortfolioTransactions } from "@/hooks/use-portfolio";
import { useWatchlist } from "@/hooks/use-stocks";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth.store";

/** Same filters as the first transactions page, so the query is shared. */
const ONE_TRANSACTION = { page: 1, limit: 1 };

interface ChecklistItem {
  id: string;
  label: string;
  href: string;
  icon: typeof Star;
  /** null while loading or when the data can't be read right now. */
  done: boolean | null;
}

/** Ticks itself from real data; hiding it is saved on the profile. */
export function GetStartedChecklist() {
  const hidden = useAuthStore((s) => s.user?.checklistHidden ?? true);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  if (hidden) return null;

  const hide = async () => {
    try {
      await updateProfile({ checklistHidden: true });
      toast.success("Checklist hidden. Bring it back from the ? menu.");
    } catch {
      toast.error("Couldn't hide the checklist. Try again.");
    }
  };

  return <ChecklistCard onHide={hide} />;
}

function ChecklistCard({ onHide }: { onHide: () => void }) {
  const watchlist = useWatchlist();
  const transactions = usePortfolioTransactions(ONE_TRANSACTION);
  const conversations = useConversations();
  const documents = useDocuments();
  const alerts = useAlerts();

  const items: ChecklistItem[] = [
    {
      id: "follow",
      label: "Follow a stock",
      href: ROUTES.watchlist,
      icon: Star,
      done: watchlist.data ? watchlist.data.length > 0 : null,
    },
    {
      id: "transaction",
      label: "Add a transaction",
      href: ROUTES.portfolio,
      icon: Wallet,
      done: transactions.data ? transactions.data.pagination.total > 0 : null,
    },
    {
      id: "copilot",
      label: "Ask the Copilot",
      href: ROUTES.copilot,
      icon: Sparkles,
      done: conversations.data ? conversations.data.length > 0 : null,
    },
    {
      id: "document",
      label: "Upload a document",
      href: ROUTES.documents,
      icon: FileText,
      done: documents.data ? documents.data.length > 0 : null,
    },
    {
      id: "alert",
      label: "Set a price alert",
      href: ROUTES.alerts,
      icon: Bell,
      done: alerts.data ? alerts.data.items.length > 0 : null,
    },
  ];

  const doneCount = items.filter((item) => item.done).length;
  const allDone = doneCount === items.length;
  const percent = Math.round((doneCount / items.length) * 100);

  return (
    <Card className="border-l-4 border-l-highlight">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2">
            <ListChecks className="size-4 text-primary" aria-hidden />
            Get started
          </CardTitle>
          <CardDescription>
            {allDone ? "All done. You know your way around." : `${doneCount} of ${items.length} done. Each one takes a minute.`}
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={onHide} aria-label="Hide Get started checklist">
          <X />
          <span className="hidden sm:inline">Hide</span>
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Get started progress"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={doneCount}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {items.map((item) => {
            const Icon = item.icon;

            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className={cn(
                    "interactive-card flex h-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    item.done ? "bg-brand-soft/60" : "bg-card",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200",
                      item.done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {item.done ? <Check className="size-3.5" aria-hidden /> : <Icon className="size-3.5" aria-hidden />}
                  </span>
                  <span className={cn("min-w-0 flex-1", item.done && "text-muted-foreground line-through")}>
                    {item.label}
                    <span className="sr-only">{item.done ? " (done)" : item.done === null ? "" : " (to do)"}</span>
                  </span>
                  {!item.done && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                </Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
