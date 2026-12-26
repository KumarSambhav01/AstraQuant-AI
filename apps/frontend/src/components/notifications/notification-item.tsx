"use client";

import Link from "next/link";
import { BellRing, Check, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/types/notifications";

interface NotificationItemProps {
  notification: AppNotification;
  compact?: boolean;
  onMarkRead?: () => void;
  onDelete?: () => void;
  busy?: boolean;
  /** Called when the symbol link is followed (e.g. to close the bell dropdown). */
  onNavigate?: () => void;
}

export function NotificationItem({
  notification,
  compact,
  onMarkRead,
  onDelete,
  busy,
  onNavigate,
}: NotificationItemProps) {
  const unread = !notification.read;

  return (
    <div
      className={cn(
        "flex gap-3 rounded-lg px-3 py-2.5",
        unread ? "bg-primary/5 dark:bg-primary/10" : undefined,
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
          unread ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        <BellRing className="size-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={cn("truncate text-sm", unread ? "font-semibold" : "font-medium")}>
            {notification.title}
          </p>
          {unread && (
            <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />
          )}
        </div>
        <p className={cn("mt-0.5 text-sm text-muted-foreground", compact && "line-clamp-2")}>
          {notification.message}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
            {formatRelativeTime(notification.createdAt)}
          </time>
          {notification.symbol && (
            <Link
              href={ROUTES.stock(notification.symbol)}
              onClick={onNavigate}
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              View {notification.symbol}
            </Link>
          )}
        </div>
      </div>

      {(onMarkRead || onDelete) && (
        <div className="flex shrink-0 items-start gap-1">
          {busy && <Loader2 className="mt-2 size-4 animate-spin text-muted-foreground" />}
          {onMarkRead && unread && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onMarkRead}
              disabled={busy}
              aria-label={`Mark "${notification.title}" read`}
              title="Mark read"
            >
              <Check />
            </Button>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onDelete}
              disabled={busy}
              aria-label={`Delete "${notification.title}"`}
              title="Delete"
            >
              <Trash2 />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
