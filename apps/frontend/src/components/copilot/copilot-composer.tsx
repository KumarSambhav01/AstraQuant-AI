"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUp, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  COPILOT_MESSAGE_MAX_LENGTH,
  copilotMessageSchema,
  type CopilotMessageValues,
} from "@/lib/validations/ai";
import { cn } from "@/lib/utils";

interface CopilotComposerProps {
  busy: boolean;
  onSend: (content: string) => void;
}

export function CopilotComposer({ busy, onSend }: CopilotComposerProps) {
  const form = useForm<CopilotMessageValues>({
    resolver: zodResolver(copilotMessageSchema),
    defaultValues: { content: "" },
  });

  const length = useWatch({ control: form.control, name: "content" }).length;
  const error = form.formState.errors.content?.message;

  const submit = form.handleSubmit(({ content }) => {
    if (busy) return;

    onSend(content);
    form.reset({ content: "" });
  });

  return (
    <form onSubmit={submit} className="space-y-1.5">
      <div className="relative">
        <Textarea
          {...form.register("content")}
          placeholder="Ask about a stock, your portfolio or recent news…"
          aria-label="Message AI Copilot"
          aria-invalid={error ? true : undefined}
          maxLength={COPILOT_MESSAGE_MAX_LENGTH}
          rows={1}
          className="max-h-48 min-h-12 resize-none pr-12"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <Button
          type="submit"
          size="icon-sm"
          disabled={busy || length === 0}
          className="absolute right-2 bottom-2"
          aria-label="Send message"
        >
          {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
        </Button>
      </div>
      <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <p className={cn(error && "text-destructive")} aria-live="polite">
          {error ?? "Enter to send, Shift + Enter for a new line. AI answers can be wrong. Not financial advice."}
        </p>
        <span className={cn("shrink-0 tabular-nums", length > COPILOT_MESSAGE_MAX_LENGTH * 0.9 && "text-foreground")}>
          {length}/{COPILOT_MESSAGE_MAX_LENGTH}
        </span>
      </div>
    </form>
  );
}
