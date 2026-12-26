"use client";

import { useState } from "react";
import { BadgeCheck, Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessages } from "@/lib/api";
import { authService } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth.store";

/** Under the email field: confirmed, or a button to send the link again. */
export function EmailStatus() {
  const user = useAuthStore((state) => state.user);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "info"; messages: string[] } | null>(null);

  if (!user) return null;

  if (user.emailVerified) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <BadgeCheck className="size-4 text-primary" aria-hidden /> Email confirmed
      </p>
    );
  }

  // Nothing the user could do about it when the server can't send email.
  if (!user.emailAvailable) return null;

  const send = async () => {
    setSending(true);
    setFeedback(null);

    try {
      const { message } = await authService.resendVerification();

      setFeedback({ tone: "info", messages: [`${message} Check your spam folder too.`] });
    } catch (error) {
      setFeedback({ tone: "error", messages: getApiErrorMessages(error) });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">Your email is not confirmed yet.</p>
        <Button type="button" variant="outline" size="sm" onClick={send} disabled={sending}>
          {sending && <Loader2 className="animate-spin" />}
          Send me the link
        </Button>
      </div>
      {feedback && <FormAlert tone={feedback.tone} messages={feedback.messages} />}
    </div>
  );
}
