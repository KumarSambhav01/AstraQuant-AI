"use client";

import { useCallback, useState } from "react";
import { Mic, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVoiceStore } from "@/store/voice.store";

export const VOICE_PRIVACY_NOTE =
  "Voice input uses your browser's speech service, which may send your voice to its own online service.";

/**
 * The one-line privacy note, shown the first time voice is used in this
 * browser (and kept on screen for that session of the component).
 */
export function useVoiceNotice() {
  const [showNotice, setShowNotice] = useState(false);

  const acknowledge = useCallback(() => {
    const state = useVoiceStore.getState();

    if (!state.noticeSeen) {
      setShowNotice(true);
      state.markNoticeSeen();
    }
  }, []);

  return { showNotice, acknowledge };
}

interface MicToggleProps {
  listening: boolean;
  onToggle: () => void;
  /** What the mic is for, e.g. "Dictate a message". */
  label: string;
  disabled?: boolean;
  size?: "icon-sm" | "icon" | "icon-lg";
  variant?: "ghost" | "outline" | "default";
  className?: string;
}

/** Tap to start, tap to stop. A growing ring shows that the browser is listening. */
export function MicToggle({
  listening,
  onToggle,
  label,
  disabled,
  size = "icon-sm",
  variant = "ghost",
  className,
}: MicToggleProps) {
  return (
    <Button
      type="button"
      size={size}
      variant={listening ? "default" : variant}
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : label}
      title={listening ? "Stop listening" : label}
      className={cn("relative isolate", className)}
    >
      {listening ? (
        <>
          <span
            aria-hidden
            className="absolute inset-0 -z-10 animate-listen rounded-[inherit] bg-primary"
          />
          <Square className="fill-current" />
        </>
      ) : (
        <Mic />
      )}
    </Button>
  );
}
