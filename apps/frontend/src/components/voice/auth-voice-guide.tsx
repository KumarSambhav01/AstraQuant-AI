"use client";

import { useState, useSyncExternalStore } from "react";
import { Square, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useVoiceSupport } from "@/hooks/use-speech-recognition";
import { speechPlayer } from "@/lib/voice/speech-player";
import { useVoiceStore, type VoiceLanguage } from "@/store/voice.store";

/** Fixed instructions (no AI call). Passwords are typed, never spoken. */
const INSTRUCTIONS: Record<"login" | "register", { en: string; hi: string }> = {
  login: {
    en: "Log in to AstraQuant. First, the email box: type your email, or tap the mic next to it and say it. I will read it back. Then type your password. For your safety, the password is never spoken or read aloud. Then tap Log in.",
    hi: "AstraQuant में लॉग इन करें। पहले ईमेल का बॉक्स: अपना ईमेल लिखें, या उसके पास वाला माइक दबाकर बोलें। मैं उसे दोहराऊंगा। फिर अपना पासवर्ड टाइप करें। आपकी सुरक्षा के लिए पासवर्ड कभी बोला या सुनाया नहीं जाता। फिर Log in दबाएं।",
  },
  register: {
    en: "Create your account. First, your full name: type it, or tap the mic next to it and say it. Next, your email, the same way. I will read each one back. Then type a password of at least 8 characters, and type it again below. For your safety, the password is never spoken or read aloud. Then tap Create account.",
    hi: "अपना खाता बनाएं। पहले अपना पूरा नाम: लिखें, या उसके पास वाला माइक दबाकर बोलें। फिर अपना ईमेल, उसी तरह। मैं हर एक को दोहराऊंगा। फिर कम से कम 8 अक्षरों का पासवर्ड टाइप करें, और नीचे फिर से टाइप करें। आपकी सुरक्षा के लिए पासवर्ड कभी बोला या सुनाया नहीं जाता। फिर Create account दबाएं।",
  },
};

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

    voice.setLanguage(language);
    const text = language === "hi-IN" ? INSTRUCTIONS[page].hi : INSTRUCTIONS[page].en;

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
