"use client";

import { useState } from "react";
import Link from "next/link";
import { BellOff, Loader2, Trash2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { AlertForm, ALERT_CHECK_NOTE } from "@/components/notifications/alert-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/common/info-tip";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useAlerts, useDeleteAlert } from "@/hooks/use-notifications";
import { getApiErrorMessages } from "@/lib/api";
import { formatDateTime, formatMoney, formatRelativeTime } from "@/lib/format";
import type { PriceAlert } from "@/types/notifications";

/** Alert prices stay in the stock's own currency (the price the alert compares against). */
const alertPrice = (alert: PriceAlert, value: string | null) =>
  formatMoney(value, alert.currency ?? "USD", { precise: true });

const describe = (alert: PriceAlert) =>
  `${alert.direction === "above" ? "At or above" : "At or below"} ${alertPrice(alert, alert.targetPrice)}`;

function DeleteAlertDialog({ alert, onClose }: { alert: PriceAlert | null; onClose: () => void }) {
  const deleteMutation = useDeleteAlert();
  const [shown, setShown] = useState(alert);

  if (alert && alert !== shown) {
    setShown(alert);
    deleteMutation.reset();
  }

  const handleDelete = async () => {
    if (!alert) return;

    try {
      await deleteMutation.mutateAsync(alert.id);
      onClose();
    } catch {
      // Shown below from deleteMutation.error.
    }
  };

  return (
    <Dialog
      open={alert !== null}
      onOpenChange={(open) => {
        if (!open && !deleteMutation.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this alert?</DialogTitle>
          <DialogDescription>
            {shown ? `${shown.symbol}: ${describe(shown).toLowerCase()}.` : null} Notifications it
            already sent are kept.
          </DialogDescription>
        </DialogHeader>
        <FormAlert messages={deleteMutation.isError ? getApiErrorMessages(deleteMutation.error) : []} />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={deleteMutation.isPending} />}>
            Cancel
          </DialogClose>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
            {deleteMutation.isPending && <Loader2 className="animate-spin" />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AlertRow({ alert, onDelete }: { alert: PriceAlert; onDelete: () => void }) {
  const triggered = alert.status === "triggered";

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={ROUTES.stock(alert.symbol)}
            className="font-semibold underline-offset-4 hover:underline"
          >
            {alert.symbol}
          </Link>
          <Badge variant={triggered ? "secondary" : "outline"}>
            {triggered ? "Triggered" : "Active"}
          </Badge>
        </div>
        <p className="mt-0.5 text-sm tabular-nums">{describe(alert)}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {triggered && alert.triggeredAt ? (
            <>
              Fired at {alertPrice(alert, alert.triggeredPrice)} ·{" "}
              <time dateTime={alert.triggeredAt} title={formatDateTime(alert.triggeredAt)}>
                {formatRelativeTime(alert.triggeredAt)}
              </time>
            </>
          ) : alert.lastCheckedAt ? (
            <>
              Last checked{" "}
              <time dateTime={alert.lastCheckedAt} title={formatDateTime(alert.lastCheckedAt)}>
                {formatRelativeTime(alert.lastCheckedAt)}
              </time>
            </>
          ) : (
            <>Created {formatRelativeTime(alert.createdAt)}</>
          )}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onDelete}
        aria-label={`Delete ${alert.symbol} alert`}
        title="Delete alert"
      >
        <Trash2 />
      </Button>
    </li>
  );
}

export function AlertsPanel() {
  const alerts = useAlerts();
  const [pendingDelete, setPendingDelete] = useState<PriceAlert | null>(null);

  const items = alerts.data?.items ?? [];
  const active = items.filter((alert) => alert.status === "active");
  const triggered = items.filter((alert) => alert.status === "triggered");
  const atLimit = alerts.data ? alerts.data.activeCount >= alerts.data.maxActive : false;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            New price alert
            <InfoTip label="Price alerts" hi={GLOSSARY_HI.priceAlert}>
              {GLOSSARY.priceAlert}
            </InfoTip>
          </CardTitle>
          <CardDescription>
            {alerts.data
              ? `${alerts.data.activeCount} of ${alerts.data.maxActive} active alerts used.`
              : "Up to 20 active alerts."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {atLimit ? (
            <FormAlert
              tone="info"
              messages={["You have 20 active alerts. Delete one to add another."]}
            />
          ) : (
            <AlertForm idPrefix="new-alert" />
          )}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Your alerts</CardTitle>
          <CardDescription>{ALERT_CHECK_NOTE}</CardDescription>
        </CardHeader>
        <CardContent>
          {alerts.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : alerts.isError ? (
            <QueryError
              error={alerts.error}
              onRetry={() => alerts.refetch()}
              retrying={alerts.isFetching}
            />
          ) : items.length === 0 ? (
            <EmptyState
              compact
              icon={BellOff}
              title="No alerts yet"
              description={<>Create one here or with &quot;Set price alert&quot; on any stock page.</>}
            />
          ) : (
            <div className="space-y-4">
              {active.length > 0 && (
                <section aria-label="Active alerts">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Active ({active.length})
                  </h3>
                  <ul className="divide-y">
                    {active.map((alert) => (
                      <AlertRow key={alert.id} alert={alert} onDelete={() => setPendingDelete(alert)} />
                    ))}
                  </ul>
                </section>
              )}
              {triggered.length > 0 && (
                <section aria-label="Triggered alerts">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Triggered ({triggered.length})
                  </h3>
                  <ul className="divide-y">
                    {triggered.map((alert) => (
                      <AlertRow key={alert.id} alert={alert} onDelete={() => setPendingDelete(alert)} />
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <DeleteAlertDialog alert={pendingDelete} onClose={() => setPendingDelete(null)} />
    </div>
  );
}
