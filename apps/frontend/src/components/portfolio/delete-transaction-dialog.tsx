"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getErrorStatus } from "@/hooks/use-stocks";
import { useDeleteTransaction } from "@/hooks/use-portfolio";
import { getApiErrorMessages } from "@/lib/api";
import { useMoney } from "@/hooks/use-money";
import { formatDateTime, formatQuantity } from "@/lib/format";
import type { PortfolioTransaction } from "@/types/portfolio";

interface DeleteTransactionDialogProps {
  /** Transaction to confirm; null keeps the dialog closed. */
  transaction: PortfolioTransaction | null;
  onClose: () => void;
}

interface DeleteError {
  conflict: boolean;
  messages: string[];
}

export function DeleteTransactionDialog({ transaction, onClose }: DeleteTransactionDialogProps) {
  const deleteMutation = useDeleteTransaction();
  const money = useMoney();
  const [error, setError] = useState<DeleteError | null>(null);
  // Keep the last transaction so the text doesn't blank out during the close animation.
  const [shown, setShown] = useState(transaction);

  if (transaction && transaction !== shown) {
    setShown(transaction);
    setError(null);
  }

  const handleDelete = async () => {
    if (!transaction) return;

    setError(null);

    try {
      await deleteMutation.mutateAsync(transaction.id);
      onClose();
    } catch (failure) {
      setError({
        conflict: getErrorStatus(failure) === 409,
        messages: getApiErrorMessages(failure),
      });
    }
  };

  return (
    <Dialog
      open={transaction !== null}
      onOpenChange={(open) => {
        if (!open && !deleteMutation.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this transaction?</DialogTitle>
          <DialogDescription>
            {shown
              ? `${shown.type} ${formatQuantity(shown.quantity)} ${shown.symbol} at ${money.format(shown.price, shown.currency, { precise: true, withOriginal: true })} on ${formatDateTime(shown.executedAt)}. Holdings and P/L will be recalculated. This can't be undone.`
              : null}
          </DialogDescription>
        </DialogHeader>

        {error?.conflict && (
          <p className="text-sm font-medium text-destructive">
            This transaction can&apos;t be deleted yet
          </p>
        )}
        <FormAlert messages={error?.messages ?? []} />

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={deleteMutation.isPending} />}>
            {error?.conflict ? "Close" : "Cancel"}
          </DialogClose>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && <Loader2 className="animate-spin" />}
            {error?.conflict ? "Try again" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
