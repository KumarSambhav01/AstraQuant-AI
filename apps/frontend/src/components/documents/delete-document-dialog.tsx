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
import { useDeleteDocument } from "@/hooks/use-documents";
import { getApiErrorMessages } from "@/lib/api";
import type { UserDocument } from "@/types/documents";

interface DeleteDocumentDialogProps {
  /** Document to confirm deletion for; null keeps the dialog closed. */
  document: UserDocument | null;
  onClose: () => void;
}

export function DeleteDocumentDialog({ document, onClose }: DeleteDocumentDialogProps) {
  const deleteMutation = useDeleteDocument();
  const [errors, setErrors] = useState<string[]>([]);
  // Keep the last name so the text doesn't blank out during the close animation.
  const [shown, setShown] = useState(document);

  if (document && document.id !== shown?.id) {
    setShown(document);
    setErrors([]);
  }

  const handleDelete = async () => {
    if (!document) return;

    setErrors([]);

    try {
      await deleteMutation.mutateAsync(document.id);
      onClose();
    } catch (error) {
      setErrors(getApiErrorMessages(error));
    }
  };

  return (
    <Dialog
      open={document !== null}
      onOpenChange={(open) => {
        if (!open && !deleteMutation.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-all">Delete {shown?.fileName}?</DialogTitle>
          <DialogDescription>
            The file and its search index are removed. Copilot chats about it stay, but can no
            longer search it.
          </DialogDescription>
        </DialogHeader>

        <FormAlert messages={errors} />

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
