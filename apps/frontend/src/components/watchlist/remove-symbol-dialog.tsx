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
import { useRemoveFromWatchlist } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";

interface RemoveSymbolDialogProps {
  /** Symbol to confirm removal for; null keeps the dialog closed. */
  symbol: string | null;
  onClose: () => void;
  onRemoved?: (symbol: string) => void;
}

export function RemoveSymbolDialog({ symbol, onClose, onRemoved }: RemoveSymbolDialogProps) {
  const removeMutation = useRemoveFromWatchlist();
  const [errors, setErrors] = useState<string[]>([]);
  // Keep the last symbol so the text doesn't blank out during the close animation.
  const [shown, setShown] = useState(symbol);

  if (symbol && symbol !== shown) {
    setShown(symbol);
    setErrors([]);
  }

  const handleRemove = async () => {
    if (!symbol) return;

    setErrors([]);

    try {
      await removeMutation.mutateAsync(symbol);
      onRemoved?.(symbol);
      onClose();
    } catch (error) {
      setErrors(getApiErrorMessages(error));
    }
  };

  return (
    <Dialog
      open={symbol !== null}
      onOpenChange={(open) => {
        if (!open && !removeMutation.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {shown} from your watchlist?</DialogTitle>
          <DialogDescription>
            You can add it again at any time.
          </DialogDescription>
        </DialogHeader>

        <FormAlert messages={errors} />

        <DialogFooter>
          <DialogClose
            render={<Button variant="outline" disabled={removeMutation.isPending} />}
          >
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            onClick={handleRemove}
            disabled={removeMutation.isPending}
          >
            {removeMutation.isPending && <Loader2 className="animate-spin" />}
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
