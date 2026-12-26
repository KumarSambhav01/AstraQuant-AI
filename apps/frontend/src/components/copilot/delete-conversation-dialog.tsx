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
import { useDeleteConversation } from "@/hooks/use-copilot";
import { getApiErrorMessages } from "@/lib/api";
import type { CopilotConversationSummary } from "@/types/ai";

interface DeleteConversationDialogProps {
  conversation: CopilotConversationSummary | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
}

export function DeleteConversationDialog({
  conversation,
  onClose,
  onDeleted,
}: DeleteConversationDialogProps) {
  const deleteMutation = useDeleteConversation();
  const [errors, setErrors] = useState<string[]>([]);
  // Keep the last title so the text doesn't blank out during the close animation.
  const [shown, setShown] = useState(conversation);

  if (conversation && conversation !== shown) {
    setShown(conversation);
    setErrors([]);
  }

  const handleDelete = async () => {
    if (!conversation) return;

    setErrors([]);

    try {
      await deleteMutation.mutateAsync(conversation.id);
      onDeleted(conversation.id);
      onClose();
    } catch (failure) {
      setErrors(getApiErrorMessages(failure));
    }
  };

  return (
    <Dialog
      open={conversation !== null}
      onOpenChange={(open) => {
        if (!open && !deleteMutation.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this conversation?</DialogTitle>
          <DialogDescription>
            {shown ? `"${shown.title}" and all its messages will be removed. This can't be undone.` : null}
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
