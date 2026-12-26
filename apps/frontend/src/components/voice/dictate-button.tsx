"use client";

import { MicToggle, useVoiceNotice } from "@/components/voice/mic-toggle";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { VOICE_ERROR_MESSAGES } from "@/lib/voice/speech-api";
import { speechPlayer } from "@/lib/voice/speech-player";
import { say } from "@/lib/voice/voice-talk";
import { useVoiceStore } from "@/store/voice.store";

/** Spoken e-mail → address: "ravi dot k at gmail dot com" → "ravi.k@gmail.com". */
export function spokenToEmail(spoken: string): string {
  const words = ` ${spoken.toLowerCase().replace(/\s+/g, " ").trim()} `;

  // Whole words only ("nathan" keeps its "at").
  return words
    .replace(/ (?:at the rate(?: of)?|at sign|at|एट द रेट|एट दा रेट|एट) /g, " @ ")
    .replace(/ (?:dot|period|point|डॉट|डोट) /g, " . ")
    .replace(/ (?:dot|period|point|डॉट|डोट) /g, " . ")
    .replace(/ (?:underscore|अंडरस्कोर) /g, " _ ")
    .replace(/ (?:dash|hyphen|डैश) /g, " - ")
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9@._+-]/g, "");
}

/** How an e-mail is read back: "ravi dot k at gmail dot com". */
export const emailForSpeech = (email: string): string =>
  email.replace(/@/g, " at ").replace(/\./g, " dot ").replace(/_/g, " underscore ").replace(/-/g, " dash ");

interface DictateButtonProps {
  /** Button label, e.g. "Say your name". */
  label: string;
  /** name: words kept as said; email: converted to an address. Never use for passwords. */
  kind: "name" | "email";
  onText: (value: string) => void;
}

/**
 * Fills one text field by voice and reads back what was understood, so the
 * user can check it. Listens only after a tap. Not for passwords: they are
 * never dictated or read aloud.
 */
export function DictateButton({ label, kind, onText }: DictateButtonProps) {
  const { acknowledge } = useVoiceNotice();
  const voice = useSpeechRecognition({
    onEnd: (finalText) => {
      const text = finalText.trim();
      if (!text) return;

      const value = kind === "email" ? spokenToEmail(text) : text.replace(/[.,!?।]+$/u, "");
      const { language, rate } = useVoiceStore.getState();

      onText(value);
      void speechPlayer.speak(
        "dictate-readback",
        kind === "email"
          ? say(language, `I wrote ${emailForSpeech(value)}. Please check it.`, `मैंने लिखा ${emailForSpeech(value)}। कृपया जांच लें।`)
          : say(language, `I wrote ${value}. Please check it.`, `मैंने लिखा ${value}। कृपया जांच लें।`),
        language,
        rate,
      );
    },
  });

  if (!voice.supported) return null;

  return (
    <span className="inline-flex flex-col items-end">
      <MicToggle
        listening={voice.listening}
        onToggle={() => {
          acknowledge();
          voice.toggle();
        }}
        label={label}
        size="icon-lg"
        variant="outline"
        className="size-10 shrink-0"
      />
      {voice.error && (
        <span role="alert" className="mt-1 max-w-48 text-right text-xs text-destructive">
          {VOICE_ERROR_MESSAGES[voice.error]}
        </span>
      )}
    </span>
  );
}
