"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BellOff, CheckCheck, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { AlertsPanel } from "@/components/notifications/alerts-panel";
import { ALERT_CHECK_NOTE } from "@/components/notifications/alert-form";
import { NotificationItem } from "@/components/notifications/notification-item";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/use-notifications";
import { getApiErrorMessages } from "@/lib/api";

const PAGE_SIZE = 20;

type TabKey = "notifications" | "alerts";

function NotificationsPanel() {
  const [page, setPage] = useState(1);
  const list = useNotifications(page, PAGE_SIZE);
  const markAll = useMarkAllNotificationsRead();
  const markOne = useMarkNotificationRead();
  const remove = useDeleteNotification();

  const data = list.data;

  // Deleting the last item of a page moves back one page.
  if (data && data.items.length === 0 && page > 1 && !list.isFetching) {
    setPage(Math.max(1, data.pagination.totalPages));
  }

  const mutationError = markAll.error ?? markOne.error ?? remove.error;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>
          All notifications
          {data && data.unreadCount > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {data.unreadCount} unread
            </span>
          )}
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => markAll.mutate()}
          disabled={!data || data.unreadCount === 0 || markAll.isPending}
        >
          {markAll.isPending ? <Loader2 className="animate-spin" /> : <CheckCheck />}
          Mark all read
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {mutationError && <FormAlert messages={getApiErrorMessages(mutationError)} />}

        {list.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : list.isError ? (
          <QueryError error={list.error} onRetry={() => list.refetch()} retrying={list.isFetching} />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description={<>When a price alert fires you&apos;ll see it here. {ALERT_CHECK_NOTE}</>}
          />
        ) : (
          <>
            <div className="-mx-3 space-y-1">
              {data?.items.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  busy={
                    (markOne.isPending && markOne.variables === notification.id) ||
                    (remove.isPending && remove.variables === notification.id)
                  }
                  onMarkRead={() => markOne.mutate(notification.id)}
                  onDelete={() => remove.mutate(notification.id)}
                />
              ))}
            </div>

            {data && data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 pt-2">
                <p className="text-xs text-muted-foreground">
                  Page {data.pagination.page} of {data.pagination.totalPages} · {data.pagination.total} total
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p - 1)}
                    disabled={!data.pagination.hasPreviousPage || list.isFetching}
                  >
                    <ChevronLeft />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!data.pagination.hasNextPage || list.isFetching}
                  >
                    Next
                    <ChevronRight />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function NotificationsView() {
  const router = useRouter();
  const pathname = usePathname();
  const tab: TabKey = useSearchParams().get("tab") === "alerts" ? "alerts" : "notifications";

  const selectTab = (value: TabKey) => {
    router.replace(value === "alerts" ? `${pathname}?tab=alerts` : pathname, { scroll: false });
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-3 sm:p-4 lg:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Price alerts and the notifications they send. {ALERT_CHECK_NOTE}
        </p>
      </div>

      <Tabs value={tab} onValueChange={(value) => selectTab(value as TabKey)} className="gap-4">
        <TabsList>
          <TabsTrigger value="notifications" className="px-3">
            Notifications
          </TabsTrigger>
          <TabsTrigger value="alerts" className="px-3">
            Alerts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notifications">{tab === "notifications" && <NotificationsPanel />}</TabsContent>
        <TabsContent value="alerts">{tab === "alerts" && <AlertsPanel />}</TabsContent>
      </Tabs>
    </div>
  );
}
