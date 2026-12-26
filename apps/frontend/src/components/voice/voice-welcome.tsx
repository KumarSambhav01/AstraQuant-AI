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
import { WELCOME_TEXT, bilingual, speechFor } from "@/lib/voice/hindi";
import { DEFAULT_ASSISTANT_NAME } from "@/lib/voice/voice-talk";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth.store";
import { useTourStore } from "@/store/tour.store";
import { VOICE_MODES, useVoiceStore, type VoiceMode } from "@/store/voice.store";

type Step = "start" | "language" | "name" | "help";

const PLAYER_ID = "voice-welcome";

const STEP_TEXT: Record<Exclude<Step, "start">, (name: string) => { en: string; hi: string }> = {
  language: () => WELCOME_TEXT.language,
  name: (name) => WELCOME_TEXT.name(name),
  help: () => WELCOME_TEXT.help,
};

/** English with the Hindi under it (always both on the welcome). */
function Both({ text, className }: { text: { en: string; hi: string }; className?: string }) {
  return (
    <span className={cn("flex flex-col items-start text-left", className)}>
      <span>{text.en}</span>
      <span lang="hi" className="text-[0.92em] opacity-80">
        {text.hi}
      </span>
    </span>
  );
}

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
  const mode = useVoiceStore((s) => s.mode);

  const open = Boolean(user) && user?.voiceWelcomeSeen === false && !closed;

  // Each step is read aloud (after the first tap, so the browser allows sound).
  useEffect(() => {
    if (!open || step === "start") return;

    const text = STEP_TEXT[step](name);
    const voice = useVoiceStore.getState();

    void speechPlayer.speak(PLAYER_ID, voice.language === "hi-IN" ? text.hi : text.en, voice.language, voice.rate);
    // The name typed later must not restart the speech.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, mode]);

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

        const done = WELCOME_TEXT.done(finalName);

        void speechPlayer.speak(PLAYER_ID, voice.language === "hi-IN" ? done.hi : done.en, voice.language, voice.rate);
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

  const chooseLanguage = (value: VoiceMode) => {
    useVoiceStore.getState().setMode(value);
    setStep("name");
  };

  const confirmName = () => {
    const parsed = assistantNameSchema.safeParse({ assistantName: name });

    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Use 2–20 letters";
      setNameError(message);
      const voice = useVoiceStore.getState();
      // The validation message in Hindi from the translation file (English if missing).
      const spoken = speechFor(bilingual(message), voice.language);

      void speechPlayer.speak(PLAYER_ID, spoken.text, spoken.language, voice.rate);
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
              <DialogDescription className="text-base" render={<div />}>
                <Both text={WELCOME_TEXT.intro} />
              </DialogDescription>
              <Button size="lg" className={big} onClick={() => setStep("language")} autoFocus>
                <Volume2 aria-hidden />
                <Both text={WELCOME_TEXT.start} />
              </Button>
            </>
          )}

          {step === "language" && (
            <>
              <DialogTitle className="text-xl">
                <Both text={WELCOME_TEXT.languageTitle} />
              </DialogTitle>
              <DialogDescription className="sr-only">The assistant speaks and listens in this language.</DialogDescription>
              <div className="grid gap-2" role="group" aria-label="Language">
                {VOICE_MODES.map(({ value, label, hint }) => (
                  <Button
                    key={value}
                    variant={mode === value ? "default" : "outline"}
                    className={cn(big, "h-auto flex-col items-start gap-0.5 py-2 text-left")}
                    lang={value === "hi-IN" ? "hi" : "en"}
                    onClick={() => chooseLanguage(value)}
                  >
                    <span className="flex items-center gap-2">
                      <Languages aria-hidden />
                      {label}
                    </span>
                    <span className="text-xs font-normal opacity-80">{hint}</span>
                  </Button>
                ))}
              </div>
            </>
          )}

          {step === "name" && (
            <>
              <DialogTitle className="text-xl">
                <Both text={WELCOME_TEXT.nameTitle} />
              </DialogTitle>
              <DialogDescription className="text-base" render={<div />}>
                <Both text={WELCOME_TEXT.nameHint} />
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
                  <Both text={{ en: nameError, hi: bilingual(nameError).hi ?? nameError }} />
                </p>
              )}
              <Button size="lg" className={big} onClick={confirmName}>
                <Mic aria-hidden />
                <Both text={WELCOME_TEXT.next} />
              </Button>
            </>
          )}

          {step === "help" && (
            <>
              <DialogTitle className="text-xl">
                <Both text={WELCOME_TEXT.helpTitle} />
              </DialogTitle>
              <DialogDescription className="text-base" render={<div />}>
                <Both text={WELCOME_TEXT.helpHint} />
              </DialogDescription>
              <div className="grid gap-2">
                <Button size="lg" className={big} disabled={saving} onClick={() => void finish(true)}>
                  {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Ear aria-hidden />}
                  <Both text={WELCOME_TEXT.yes} />
                </Button>
                <Button size="lg" variant="outline" className={big} disabled={saving} onClick={() => void finish(false)}>
                  <EyeOff aria-hidden />
                  <Both text={WELCOME_TEXT.no} />
                </Button>
              </div>
              <FormAlert messages={saveError} />
            </>
          )}

          <Button
            variant="ghost"
            className="h-auto min-h-11 w-full py-2"
            onClick={skip}
            disabled={saving}
          >
            <Both text={WELCOME_TEXT.skip} className="items-center" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
