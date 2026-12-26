"use client";

import { useEffect, useState } from "react";
import { Ear, EyeOff, Languages, Loader2, Mic, Sparkles, Volume2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DictateButton } from "@/components/voice/dictate-button";
import { getApiErrorMessages } from "@/lib/api";
import { assistantNameSchema } from "@/lib/validations/voice";
import { speechPlayer } from "@/lib/voice/speech-player";
import { DEFAULT_ASSISTANT_NAME, say } from "@/lib/voice/voice-talk";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth.store";
import { useTourStore } from "@/store/tour.store";
import { VOICE_LANGUAGES, useVoiceStore, type VoiceLanguage } from "@/store/voice.store";

type Step = "start" | "language" | "name" | "help";

const PLAYER_ID = "voice-welcome";

const STEP_TEXT: Record<Exclude<Step, "start">, (name: string) => { en: string; hi: string }> = {
  language: () => ({
    en: "Welcome to AstraQuant. Which language should I speak? Tap English or Hindi.",
    hi: "AstraQuant में आपका स्वागत है। मैं किस भाषा में बोलूं? English या हिन्दी दबाएं।",
  }),
  name: (name) => ({
    en: `I am your voice assistant. My name is ${name}. You can give me another name: type it, or tap the mic and say it. Then tap Next.`,
    hi: `मैं आपका वॉइस असिस्टेंट हूं। मेरा नाम ${name} है। आप मेरा नया नाम रख सकते हैं: लिखें, या माइक दबाकर बोलें। फिर Next दबाएं।`,
  }),
  help: () => ({
    en: "Do you want voice help? I will read each page and every button you touch, and make text bigger.",
    hi: "क्या आप आवाज़ से मदद चाहते हैं? मैं हर पेज और आपका छुआ हर बटन पढ़ूंगा, और अक्षर बड़े कर दूंगा।",
  }),
};

/**
 * First-login welcome, spoken and written, with large icon buttons: language,
 * the assistant's name, and "Do you want voice help?". Sound starts only after
 * the first tap. Skippable; saved on the profile so it is never shown twice.
 * The guided tour is offered afterwards.
 */
export function VoiceWelcome() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const closed = useTourStore((s) => s.welcomeClosed);
  const [step, setStep] = useState<Step>("start");
  const [name, setName] = useState(user?.assistantName || DEFAULT_ASSISTANT_NAME);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string[]>([]);
  const language = useVoiceStore((s) => s.language);

  const open = Boolean(user) && user?.voiceWelcomeSeen === false && !closed;

  // Each step is read aloud (after the first tap, so the browser allows sound).
  useEffect(() => {
    if (!open || step === "start") return;

    const text = STEP_TEXT[step](name);
    const voice = useVoiceStore.getState();

    void speechPlayer.speak(PLAYER_ID, voice.language === "hi-IN" ? text.hi : text.en, voice.language, voice.rate);
    // The name typed later must not restart the speech.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, language]);

  const finish = async (voiceHelp: boolean | null) => {
    setSaving(true);
    setSaveError([]);

    const parsed = assistantNameSchema.safeParse({ assistantName: name });

    try {
      await updateProfile({
        voiceWelcomeSeen: true,
        ...(voiceHelp === null ? {} : { voiceHelp }),
        ...(voiceHelp !== null && parsed.success ? { assistantName: parsed.data.assistantName } : {}),
      });
      useTourStore.getState().closeWelcome();

      if (voiceHelp !== null) {
        const finalName = parsed.success ? parsed.data.assistantName : DEFAULT_ASSISTANT_NAME;
        const voice = useVoiceStore.getState();

        void speechPlayer.speak(
          PLAYER_ID,
          say(
            voice.language,
            `All set. I'm ${finalName}. Tap the round mic button at the bottom any time to talk to me.`,
            `सब तैयार है। मैं ${finalName} हूं। मुझसे बात करने के लिए नीचे गोल माइक बटन कभी भी दबाएं।`,
          ),
          voice.language,
          voice.rate,
        );
      } else {
        speechPlayer.stop();
      }
    } catch (error) {
      setSaveError(getApiErrorMessages(error));
      // A failed save must not trap the user: closing still works for this session.
    } finally {
      setSaving(false);
    }
  };

  const skip = () => {
    speechPlayer.stop();
    useTourStore.getState().closeWelcome();
    void updateProfile({ voiceWelcomeSeen: true }).catch(() => undefined);
  };

  const chooseLanguage = (value: VoiceLanguage) => {
    useVoiceStore.getState().setLanguage(value);
    setStep("name");
  };

  const confirmName = () => {
    const parsed = assistantNameSchema.safeParse({ assistantName: name });

    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Use 2–20 letters";
      setNameError(message);
      const voice = useVoiceStore.getState();
      void speechPlayer.speak(PLAYER_ID, message, voice.language === "hi-IN" ? "en-IN" : voice.language, voice.rate);
      return;
    }

    setNameError(null);
    setName(parsed.data.assistantName);
    setStep("help");
  };

  const big = "h-auto min-h-16 w-full justify-start gap-3 px-4 py-3 text-base [&_svg:not([class*='size-'])]:size-6";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) skip();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <div className="space-y-5">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {step === "language" ? (
              <Languages className="size-7" aria-hidden />
            ) : step === "name" ? (
              <Mic className="size-7" aria-hidden />
            ) : step === "help" ? (
              <Ear className="size-7" aria-hidden />
            ) : (
              <Sparkles className="size-7" aria-hidden />
            )}
          </div>

          {step === "start" && (
            <>
              <DialogTitle className="text-xl">Welcome to AstraQuant AI</DialogTitle>
              <DialogDescription className="text-base">
                Let&apos;s set up your voice assistant. It can talk to you and listen to you. / आइए आपका वॉइस
                असिस्टेंट तैयार करें।
              </DialogDescription>
              <Button size="lg" className={big} onClick={() => setStep("language")} autoFocus>
                <Volume2 aria-hidden />
                Start with sound / आवाज़ के साथ शुरू करें
              </Button>
            </>
          )}

          {step === "language" && (
            <>
              <DialogTitle className="text-xl">Choose a language / भाषा चुनें</DialogTitle>
              <DialogDescription className="sr-only">The assistant speaks and listens in this language.</DialogDescription>
              <div className="grid gap-2" role="group" aria-label="Language">
                {VOICE_LANGUAGES.map(({ value, label }) => (
                  <Button
                    key={value}
                    variant={language === value ? "default" : "outline"}
                    className={big}
                    lang={value === "hi-IN" ? "hi" : "en"}
                    onClick={() => chooseLanguage(value)}
                  >
                    <Languages aria-hidden />
                    {label}
                  </Button>
                ))}
              </div>
            </>
          )}

          {step === "name" && (
            <>
              <DialogTitle className="text-xl">{say(language, "Name your assistant", "असिस्टेंट का नाम रखें")}</DialogTitle>
              <DialogDescription className="text-base">
                {say(language, "2–20 letters, any language.", "2–20 अक्षर, किसी भी भाषा में।")}
              </DialogDescription>
              <div className="flex gap-2">
                <label htmlFor="welcome-assistant-name" className="sr-only">
                  Assistant name
                </label>
                <Input
                  id="welcome-assistant-name"
                  value={name}
                  maxLength={20}
                  autoComplete="off"
                  className="h-12 text-lg"
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? "welcome-assistant-name-error" : undefined}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") confirmName();
                  }}
                />
                <DictateButton label="Say a name" kind="name" onText={(text) => setName(text.replace(/\s+/g, ""))} />
              </div>
              {nameError && (
                <p id="welcome-assistant-name-error" role="alert" className="text-sm text-destructive">
                  {nameError}
                </p>
              )}
              <Button size="lg" className={big} onClick={confirmName}>
                <Mic aria-hidden />
                {say(language, "Next", "आगे")}
              </Button>
            </>
          )}

          {step === "help" && (
            <>
              <DialogTitle className="text-xl">{say(language, "Do you want voice help?", "क्या आप आवाज़ से मदद चाहते हैं?")}</DialogTitle>
              <DialogDescription className="text-base">
                {say(
                  language,
                  "Pages and buttons are read aloud, with bigger text. You can change this in Settings.",
                  "पेज और बटन पढ़कर सुनाए जाएंगे, अक्षर बड़े होंगे। इसे सेटिंग्स में बदल सकते हैं।",
                )}
              </DialogDescription>
              <div className="grid gap-2">
                <Button size="lg" className={big} disabled={saving} onClick={() => void finish(true)}>
                  {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Ear aria-hidden />}
                  {say(language, "Yes, help me by voice", "हां, आवाज़ से मदद करें")}
                </Button>
                <Button size="lg" variant="outline" className={big} disabled={saving} onClick={() => void finish(false)}>
                  <EyeOff aria-hidden />
                  {say(language, "No, thanks", "नहीं, धन्यवाद")}
                </Button>
              </div>
              <FormAlert messages={saveError} />
            </>
          )}

          <Button
            variant="ghost"
            className={cn("w-full", step === "start" && "min-h-11")}
            onClick={skip}
            disabled={saving}
          >
            {step === "start" ? "Skip / छोड़ें" : say(language, "Skip", "छोड़ें")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
