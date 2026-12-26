"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { NotificationItem } from "@/components/notifications/notification-item";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from "@/hooks/use-notifications";
import { getApiErrorMessages } from "@/lib/api";

const RECENT_LIMIT = 5;

/** Navbar bell: unread badge (refreshed every 60 s) and the 5 latest notifications. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const recent = useNotifications(1, RECENT_LIMIT, open);
  const markAll = useMarkAllNotificationsRead();
  const markOne = useMarkNotificationRead();

  const count = unread.data ?? 0;
  const badge = count > 99 ? "99+" : String(count);
  const items = recent.data?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
          />
        }
      >
        <Bell className="size-4" />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white"
          >
            {badge}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="flex w-[min(24rem,calc(100vw-1rem))] flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <PopoverTitle>Notifications</PopoverTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => markAll.mutate()}
            disabled={count === 0 || markAll.isPending}
          >
            {markAll.isPending ? <Loader2 className="animate-spin" /> : <CheckCheck />}
            Mark all read
          </Button>
        </div>

        <div className="max-h-96 overflow-y-auto p-1">
          {recent.isPending ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : recent.isError ? (
            <div className="space-y-2 p-3">
              <FormAlert messages={getApiErrorMessages(recent.error)} />
              <Button variant="outline" size="sm" onClick={() => recent.refetch()}>
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium">No notifications yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Set a price alert on any stock page to hear when it hits your target.
              </p>
            </div>
          ) : (
            items.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                compact
                busy={markOne.isPending && markOne.variables === notification.id}
                onMarkRead={() => markOne.mutate(notification.id)}
                onNavigate={() => {
                  if (!notification.read) markOne.mutate(notification.id);
                  setOpen(false);
                }}
              />
            ))
          )}
          {(markAll.isError || markOne.isError) && (
            <div className="p-2">
              <FormAlert messages={getApiErrorMessages(markAll.error ?? markOne.error)} />
            </div>
          )}
        </div>

        <div className="border-t p-1">
          <Link
            href={ROUTES.notifications}
            onClick={() => setOpen(false)}
            className={buttonVariants({ variant: "ghost", size: "sm", className: "w-full" })}
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
