"use client";

import { Loader2, Mic, Square, Volume2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { FillPhase, VoiceFormFiller } from "@/hooks/use-voice-form-filler";
import { VOICE_ERROR_MESSAGES } from "@/lib/voice/speech-api";
import { useAssistantName } from "@/lib/voice/voice-talk";
import { cn } from "@/lib/utils";

const STATUS: Record<FillPhase, string> = {
  idle: "",
  speaking: "Speaking",
  listening: "Listening",
  checking: "Checking",
  waiting: "Waiting for your answer",
  review: "Ready to check and save",
  manual: "Please type the answer",
};

/**
 * The assistant inside a form being filled by voice: the current question,
 * what was heard, a mic to answer, and Stop. Saving is the form's own button.
 */
export function VoiceFillPanel({ filler }: { filler: VoiceFormFiller }) {
  const name = useAssistantName();

  if (!filler.active) return null;

  const { phase } = filler;

  return (
    <div className="space-y-3 rounded-xl bg-primary/5 p-3 ring-1 ring-primary/20" aria-label={`${name} is filling in this form`} role="group">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          {phase === "checking" ? <Loader2 className="size-4 animate-spin" /> : phase === "listening" ? <Mic className="size-4" /> : <Volume2 className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{name}</p>
          <p className="text-base leading-snug">{filler.prompt}</p>
          {phase === "listening" && (
            <p className={cn("mt-1 min-h-5 break-words text-sm", !filler.live && "text-muted-foreground")}>
              {filler.live || "Listening…"}
            </p>
          )}
          {filler.error && <p className="mt-1 text-sm text-destructive">{VOICE_ERROR_MESSAGES[filler.error]}</p>}
          {filler.noVoice && (
            <p className="mt-1 text-xs text-muted-foreground">No Hindi voice on this device, so questions are shown as text.</p>
          )}
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={filler.stop} aria-label="Stop filling by voice">
          <X />
        </Button>
      </div>

      {/* Status only, so a screen reader doesn't talk over the spoken question. */}
      <p className="sr-only" role="status" aria-live="polite">
        {STATUS[phase]}
      </p>

      <div className="flex flex-wrap gap-2">
        {filler.blocked && (
          <Button type="button" size="lg" onClick={filler.replay}>
            <Volume2 aria-hidden />
            Tap to listen
          </Button>
        )}
        {phase !== "review" && phase !== "manual" && (
          <Button
            type="button"
            size="lg"
            variant={phase === "listening" ? "default" : "outline"}
            onClick={filler.answer}
            aria-pressed={phase === "listening"}
          >
            {phase === "listening" ? <Square className="fill-current" aria-hidden /> : <Mic aria-hidden />}
            {phase === "listening" ? "Done speaking" : "Answer by voice"}
          </Button>
        )}
        <Button type="button" size="lg" variant="ghost" onClick={filler.stop}>
          <X aria-hidden />
          Stop voice
        </Button>
      </div>
    </div>
  );
}
