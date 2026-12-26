"use client";

import { useEffect, useRef } from "react";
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
import { MicToggle, VOICE_PRIVACY_NOTE, useVoiceNotice } from "@/components/voice/mic-toggle";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { VOICE_ERROR_MESSAGES } from "@/lib/voice/speech-api";
import { useVoiceStore } from "@/store/voice.store";

interface CopilotComposerProps {
  busy: boolean;
  onSend: (content: string) => void;
}

const joinText = (...parts: string[]) =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, COPILOT_MESSAGE_MAX_LENGTH);

export function CopilotComposer({ busy, onSend }: CopilotComposerProps) {
  const form = useForm<CopilotMessageValues>({
    resolver: zodResolver(copilotMessageSchema),
    // A question spoken on another page arrives prefilled; it is never sent by itself.
    defaultValues: { content: useVoiceStore.getState().copilotDraft ?? "" },
  });

  const length = useWatch({ control: form.control, name: "content" }).length;
  const error = form.formState.errors.content?.message;
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  /** What was typed before dictation started; speech is appended to it. */
  const baseRef = useRef("");

  const submit = form.handleSubmit(({ content }) => {
    if (busy) return;

    const voiceState = useVoiceStore.getState();

    // A dictated message gets its answer read aloud (if the setting is on).
    voiceState.setSpeakNextCopilotAnswer(voiceState.copilotDictated && voiceState.speakAnswers);
    voiceState.setCopilotDictated(false);
    onSend(content);
    form.reset({ content: "" });
  });

  const { showNotice, acknowledge } = useVoiceNotice();
  const voice = useSpeechRecognition({
    continuous: true,
    onResult: (finalText, interim) => {
      form.setValue("content", joinText(baseRef.current, finalText, interim));
    },
    onEnd: (finalText) => {
      const content = joinText(baseRef.current, finalText);

      form.setValue("content", content, { shouldValidate: content.length > 0 });

      if (finalText) useVoiceStore.getState().setCopilotDictated(true);
      // Never sent by voice alone: the text waits for the user to check, edit and send.
      textareaRef.current?.focus();
    },
  });

  useEffect(() => {
    useVoiceStore.getState().setCopilotDraft(null);
  }, []);

  const toggleMic = () => {
    if (!voice.listening) {
      acknowledge();
      baseRef.current = form.getValues("content");
    }

    voice.toggle();
  };

  const { ref: registerRef, ...contentField } = form.register("content");
  const voiceMessage = voice.error ? VOICE_ERROR_MESSAGES[voice.error] : null;

  return (
    <form onSubmit={submit} className="space-y-1.5">
      <div className="relative">
        <Textarea
          {...contentField}
          ref={(element) => {
            registerRef(element);
            textareaRef.current = element;
          }}
          placeholder={
            voice.listening ? "Listening… speak now" : "Ask about a stock, your portfolio or recent news…"
          }
          aria-label="Message AI Copilot"
          aria-invalid={error ? true : undefined}
          aria-describedby="copilot-composer-status"
          maxLength={COPILOT_MESSAGE_MAX_LENGTH}
          readOnly={voice.listening}
          rows={1}
          className={cn("max-h-48 min-h-12 resize-none pr-12", voice.supported && "pr-22")}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (voice.listening) voice.stop();
              else void submit();
            }
          }}
        />
        <div className="absolute right-2 bottom-2 flex items-center gap-1">
          {voice.supported && (
            <MicToggle
              listening={voice.listening}
              onToggle={toggleMic}
              label="Dictate a message"
              disabled={busy}
            />
          )}
          <Button
            type="submit"
            size="icon-sm"
            disabled={busy || length === 0 || voice.listening}
            aria-label="Send message"
          >
            {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </div>
      </div>
      {(showNotice || voiceMessage) && (
        <p
          role={voiceMessage ? "alert" : undefined}
          className={cn("text-xs", voiceMessage ? "text-destructive" : "text-muted-foreground")}
        >
          {voiceMessage ?? VOICE_PRIVACY_NOTE}
        </p>
      )}
      <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <p id="copilot-composer-status" className={cn(error && "text-destructive")} aria-live="polite">
          {error ??
            (voice.listening
              ? "Listening… tap the stop button when you're done. You can edit the text before sending."
              : "Enter to send, Shift + Enter for a new line. AI answers can be wrong. Not financial advice.")}
        </p>
        <span className={cn("shrink-0 tabular-nums", length > COPILOT_MESSAGE_MAX_LENGTH * 0.9 && "text-foreground")}>
          {length}/{COPILOT_MESSAGE_MAX_LENGTH}
        </span>
      </div>
    </form>
  );
}
