"use client";

import { useState, useSyncExternalStore } from "react";
import { Square, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useVoiceSupport } from "@/hooks/use-speech-recognition";
import { AUTH_INSTRUCTIONS } from "@/lib/voice/hindi";
import { speechPlayer } from "@/lib/voice/speech-player";
import { useVoiceStore, type VoiceLanguage } from "@/store/voice.store";


const PLAYER_ID = "auth-guide";

/** Speaker buttons on the login and register pages: read the instructions in English or Hindi. */
export function AuthVoiceGuide({ page }: { page: "login" | "register" }) {
  const { synthesis } = useVoiceSupport();
  const player = useSyncExternalStore(speechPlayer.subscribe, speechPlayer.getSnapshot, speechPlayer.getServerSnapshot);
  const playing = player.ownerId === PLAYER_ID && player.status !== "idle";
  /** Text shown because it could not be spoken (no Hindi voice, or the browser blocked speech). */
  const [shown, setShown] = useState<{ text: string; note: string } | null>(null);

  if (!synthesis) return null;

  const listen = (language: VoiceLanguage) => {
    const voice = useVoiceStore.getState();

    // Auto follows the language picked here; a fixed setting stays as it is.
    voice.noteReplyLanguage(language);
    const text = language === "hi-IN" ? AUTH_INSTRUCTIONS[page].hi : AUTH_INSTRUCTIONS[page].en;

    setShown(null);
    void speechPlayer.speak(PLAYER_ID, text, language, voice.rate).then((outcome) => {
      if (outcome === "no-voice") {
        setShown({ text, note: "This device has no Hindi voice installed, so here are the instructions as text." });
      } else if (outcome === "blocked" || outcome === "unsupported") {
        setShown({ text, note: "Your browser did not allow speech, so here are the instructions as text." });
      }
    });
  };

  return (
    <div className="space-y-2">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Listen to the instructions">
      {playing ? (
        <Button type="button" variant="outline" size="lg" onClick={() => speechPlayer.stop()}>
          <Square className="fill-current" aria-hidden />
          Stop
        </Button>
      ) : (
        <>
          <Button type="button" variant="outline" size="lg" onClick={() => listen("en-IN")}>
            <Volume2 aria-hidden />
            Listen to instructions
          </Button>
          <Button type="button" variant="outline" size="lg" lang="hi" onClick={() => listen("hi-IN")}>
            <Volume2 aria-hidden />
            हिन्दी में सुनें
          </Button>
        </>
      )}
    </div>
    {shown && (
      <div className="rounded-lg bg-muted p-3 text-sm" role="status">
        <p className="text-xs text-muted-foreground">{shown.note}</p>
        <p className="mt-1">{shown.text}</p>
      </div>
    )}
    </div>
  );
}
