"use client";

import { useId, useSyncExternalStore } from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useVoiceSupport } from "@/hooks/use-speech-recognition";
import { speechPlayer } from "@/lib/voice/speech-player";
import { cn } from "@/lib/utils";
import { textLanguage } from "@/lib/voice/language";
import { SPEECH_RATES, useVoiceStore } from "@/store/voice.store";

interface ListenButtonProps {
  /** Markdown or plain text; it is cleaned before reading. */
  text: string;
  /** What is read, for the button label ("Listen to the answer"). */
  label?: string;
  /** The text is always English (e.g. the cached AI brief): never read it with a Hindi voice. */
  english?: boolean;
  /** Stable player id (e.g. the message id), so audio started elsewhere shows here as playing. */
  playerId?: string;
  className?: string;
}

/**
 * Reads text aloud with the browser's own voices: play, pause/resume, stop and
 * speed. One text plays at a time across the app; hidden when unsupported.
 */
export function ListenButton({ text, label = "Listen", english, playerId, className }: ListenButtonProps) {
  const generatedId = useId();
  const id = playerId ?? generatedId;
  const { synthesis } = useVoiceSupport();
  const player = useSyncExternalStore(
    speechPlayer.subscribe,
    speechPlayer.getSnapshot,
    speechPlayer.getServerSnapshot,
  );
  const chosen = useVoiceStore((s) => s.language);
  // An answer written in Hindi is read with a Hindi voice, one in English with an English voice (Auto mixes both).
  const language = english ? (chosen === "hi-IN" ? "en-IN" : chosen) : textLanguage(text, chosen);
  const rate = useVoiceStore((s) => s.rate);
  const setRate = useVoiceStore((s) => s.setRate);

  if (!synthesis || !text.trim()) return null;

  const mine = player.ownerId === id;
  const status = mine ? player.status : "idle";

  const cycleRate = () => {
    const next = SPEECH_RATES[(SPEECH_RATES.indexOf(rate as (typeof SPEECH_RATES)[number]) + 1) % SPEECH_RATES.length];

    setRate(next);
    if (mine) speechPlayer.setRate(next);
  };

  return (
    <div
      role="group"
      aria-label={`${label}: playback controls`}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {status === "idle" ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => speechPlayer.play(id, text, language, rate)}
          className="text-muted-foreground"
        >
          <Volume2 aria-hidden />
          {label}
        </Button>
      ) : (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => (status === "playing" ? speechPlayer.pause() : speechPlayer.resume())}
            aria-label={status === "playing" ? "Pause reading" : "Resume reading"}
            title={status === "playing" ? "Pause" : "Resume"}
          >
            {status === "playing" ? <Pause /> : <Play />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => speechPlayer.stop()}
            aria-label="Stop reading"
            title="Stop"
          >
            <Square />
          </Button>
          {status === "playing" && (
            <span aria-hidden className="mx-1 flex h-3.5 items-end gap-0.5">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="h-full w-0.5 origin-bottom animate-voice-bar rounded-full bg-primary"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </span>
          )}
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={cycleRate}
        aria-label={`Reading speed ${rate} times. Change speed`}
        title="Reading speed"
        className="min-w-10 px-1.5 text-muted-foreground tabular-nums"
      >
        {rate}×
      </Button>
      <span className="sr-only" aria-live="polite">
        {status === "playing" ? "Reading aloud" : status === "paused" ? "Reading paused" : ""}
      </span>
    </div>
  );
}
