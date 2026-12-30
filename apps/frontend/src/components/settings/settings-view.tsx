"use client";

import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Compass, ListChecks, Loader2, Mic, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { EmailStatus } from "@/components/settings/email-status";
import { DeleteAccountCard } from "@/components/settings/delete-account-card";
import { FormAlert } from "@/components/auth/form-alert";
import { CurrencyPicker } from "@/components/currency/currency-picker";
import { RatesAttribution } from "@/components/currency/rates-attribution";
import { useDisplayCurrency, useExchangeRates } from "@/hooks/use-money";
import { FormField } from "@/components/auth/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/common/info-tip";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiErrorMessages } from "@/lib/api";
import { changeThemeSmoothly } from "@/lib/theme-transition";
import { celebrateSave } from "@/lib/celebrate";
import { cn } from "@/lib/utils";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordFormInput,
  type ChangePasswordFormValues,
  type ProfileFormInput,
  type ProfileFormValues,
} from "@/lib/validations/auth";
import { useAuthStore } from "@/store/auth.store";
import { useTourStore } from "@/store/tour.store";
import { Switch } from "@/components/ui/switch";
import { VOICE_PRIVACY_NOTE } from "@/components/voice/mic-toggle";
import { ListenButton } from "@/components/voice/listen-button";
import { useVoiceSupport } from "@/hooks/use-speech-recognition";
import { useAssistantName } from "@/lib/voice/voice-talk";
import { SPEECH_RATES, VOICE_MODES, useVoiceStore, type VoiceLanguage } from "@/store/voice.store";
import { DictateButton } from "@/components/voice/dictate-button";
import {
  assistantNameSchema,
  type AssistantNameInput,
  type AssistantNameValues,
} from "@/lib/validations/voice";
import { DEFAULT_ASSISTANT_NAME } from "@/lib/voice/voice-talk";

type Feedback = { tone: "error" | "info"; messages: string[] } | null;

function ProfileCard() {
  const user = useAuthStore((state) => state.user);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name ?? "" },
    mode: "onTouched",
  });

  const onSubmit = async ({ name }: ProfileFormValues) => {
    setFeedback(null);

    try {
      await updateProfile({ name });
      reset({ name });
      setFeedback({ tone: "info", messages: ["Name updated."] });
      celebrateSave("Name saved");
    } catch (error) {
      setFeedback({ tone: "error", messages: getApiErrorMessages(error) });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Your name appears in the app. Your email is your sign-in and can’t be changed.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {feedback && <FormAlert tone={feedback.tone} messages={feedback.messages} />}

          <FormField id="settings-name" label="Full name" error={errors.name?.message}>
            <Input
              id="settings-name"
              autoComplete="name"
              className="h-10"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "settings-name-error" : undefined}
              disabled={isSubmitting}
              {...register("name")}
            />
          </FormField>

          <FormField id="settings-email" label="Email">
            <Input
              id="settings-email"
              type="email"
              value={user?.email ?? ""}
              readOnly
              aria-readonly
              className="h-10 bg-muted/50 text-muted-foreground"
            />
          </FormField>
          <EmailStatus />

          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? "Saving…" : "Save name"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const changePassword = useAuthStore((state) => state.changePassword);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormInput, unknown, ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
    mode: "onTouched",
  });

  const onSubmit = async ({ currentPassword, newPassword }: ChangePasswordFormValues) => {
    setFeedback(null);

    try {
      await changePassword({ currentPassword, newPassword });
      reset();
      celebrateSave("Password changed");
      setFeedback({
        tone: "info",
        messages: ["Password changed. You’ve been signed out on every other device."],
      });
    } catch (error) {
      setFeedback({ tone: "error", messages: getApiErrorMessages(error) });
    }
  };

  const fieldProps = (id: keyof ChangePasswordFormInput) => ({
    id: `settings-${id}`,
    "aria-invalid": Boolean(errors[id]),
    "aria-describedby": errors[id] ? `settings-${id}-error` : undefined,
    disabled: isSubmitting,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>
          8 to 128 characters. Changing it signs you out on all other devices; you stay signed in here.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {feedback && <FormAlert tone={feedback.tone} messages={feedback.messages} />}

          <FormField id="settings-currentPassword" label="Current password" error={errors.currentPassword?.message}>
            <PasswordInput {...fieldProps("currentPassword")} autoComplete="current-password" {...register("currentPassword")} />
          </FormField>

          <FormField id="settings-newPassword" label="New password" error={errors.newPassword?.message}>
            <PasswordInput
              {...fieldProps("newPassword")}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              {...register("newPassword")}
            />
          </FormField>

          <FormField id="settings-confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
            <PasswordInput
              {...fieldProps("confirmPassword")}
              autoComplete="new-password"
              placeholder="Repeat the new password"
              {...register("confirmPassword")}
            />
          </FormField>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? "Changing…" : "Change password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const THEMES: { value: "light" | "dark" | "system"; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function AppearanceCard() {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known after hydration.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const current = mounted ? (theme ?? "system") : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>System follows your device’s light or dark setting.</CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 sm:max-w-md">
          {THEMES.map(({ value, label, icon: Icon }) => {
            const selected = current === value;

            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!mounted}
                onClick={() => changeThemeSmoothly(value, setTheme)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
                  selected && "border-primary bg-primary/5 text-primary hover:bg-primary/10",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

const VOICE_SAMPLES: Record<VoiceLanguage, string> = {
  "en-IN": "Your portfolio is worth $12,450.75, up 1.8% today.",
  "en-US": "Your portfolio is worth $12,450.75, up 1.8% today.",
  "hi-IN": "आपके पोर्टफोलियो की कीमत $12,450.75 है, आज +1.8% ऊपर।",
};

/** The assistant's name (saved on the profile, used in the panel and greetings). */
function AssistantNameForm() {
  const saved = useAuthStore((s) => s.user?.assistantName) || DEFAULT_ASSISTANT_NAME;
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AssistantNameInput, unknown, AssistantNameValues>({
    resolver: zodResolver(assistantNameSchema),
    values: { assistantName: saved },
    mode: "onTouched",
  });

  const onSubmit = async ({ assistantName }: AssistantNameValues) => {
    setFeedback(null);

    try {
      await updateProfile({ assistantName });
      reset({ assistantName });
      celebrateSave("Name saved");
      setFeedback({ tone: "info", messages: [`Your assistant is now called ${assistantName}.`] });
    } catch (error) {
      setFeedback({ tone: "error", messages: getApiErrorMessages(error) });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-2">
      <FormField id="settings-assistant-name" label="Assistant name" error={errors.assistantName?.message}>
        <div className="flex gap-2">
          <Input
            id="settings-assistant-name"
            autoComplete="off"
            maxLength={20}
            className="h-10"
            aria-invalid={Boolean(errors.assistantName)}
            aria-describedby={errors.assistantName ? "settings-assistant-name-error" : "settings-assistant-name-hint"}
            disabled={isSubmitting}
            {...register("assistantName")}
          />
          <DictateButton
            label="Say the assistant's name"
            kind="name"
            onText={(text) => setValue("assistantName", text.replace(/\s+/g, ""), { shouldDirty: true, shouldValidate: true })}
          />
        </div>
      </FormField>
      <p id="settings-assistant-name-hint" className="text-xs text-muted-foreground">
        2–20 letters, any language (default {DEFAULT_ASSISTANT_NAME}). You can say it before a request, like
        “{saved}, open portfolio”. The mic still only listens after you tap it.
      </p>
      {feedback && <FormAlert tone={feedback.tone} messages={feedback.messages} />}
      <Button type="submit" variant="outline" disabled={isSubmitting || !isDirty}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        Save name
      </Button>
    </form>
  );
}

/** Voice help mode (saved on the profile). */
function VoiceHelpSwitch() {
  const voiceHelp = useAuthStore((s) => s.user?.voiceHelp ?? false);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string[]>([]);

  const toggle = async (checked: boolean) => {
    setSaving(true);
    setError([]);

    try {
      await updateProfile({ voiceHelp: checked });
    } catch (failure) {
      setError(getApiErrorMessages(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="voice-help" className="text-sm font-medium">
            Voice help
          </label>
          <p className="text-xs text-muted-foreground">
            Reads a short summary when a page opens and the name of a button or field when you touch it (or press
            and hold), with larger text and buttons. Also: “turn on voice help” / “वॉइस हेल्प बंद करो”. Not
            needed with a screen reader.
          </p>
        </div>
        <Switch id="voice-help" checked={voiceHelp} disabled={saving} onCheckedChange={(checked) => void toggle(checked)} />
      </div>
      <FormAlert messages={error} />
    </div>
  );
}

const choiceClass = (selected: boolean) =>
  cn(
    "rounded-lg border px-3 py-2 text-sm font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
    selected && "border-primary bg-primary/5 text-primary hover:bg-primary/10",
  );

/** "Answer when I say its name": off by default, with a clear microphone note. */
function HandsFreeSwitch() {
  const wakeWord = useVoiceStore((s) => s.wakeWord);
  const name = useAssistantName();

  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="flex items-center gap-2">
            <label htmlFor="voice-wake-word" className="text-sm font-medium">
              Answer when I say its name
            </label>
            <InfoTip label="Hands-free" hi={GLOSSARY_HI.handsFree}>
              {GLOSSARY.handsFree}
            </InfoTip>
          </span>
          <p className="text-xs text-muted-foreground">
            Say “{name}, open portfolio” without tapping. Off by default.
          </p>
        </div>
        <Switch
          id="voice-wake-word"
          checked={wakeWord}
          onCheckedChange={(checked) => useVoiceStore.getState().setWakeWord(checked)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        <strong className="font-medium text-foreground">While this is on, the microphone stays on</strong> and your
        browser may send what it hears to its online speech service. The app only looks for “{name}” and ignores
        and never keeps anything else. A “Listening for {name}” sign stays on screen with an off button. It pauses
        while speaking, when this tab is hidden and after 10 idle minutes.
      </p>
    </div>
  );
}

function VoiceCard() {
  const { recognition, synthesis } = useVoiceSupport();
  const mode = useVoiceStore((s) => s.mode);
  const speakAnswers = useVoiceStore((s) => s.speakAnswers);
  const rate = useVoiceStore((s) => s.rate);
  const { setMode, setSpeakAnswers, setRate } = useVoiceStore.getState();
  // Saved in this browser: known only after hydration.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  return (
    <Card id="voice" className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mic className="size-4 text-primary" aria-hidden />
          Voice
        </CardTitle>
        <CardDescription>
          Talk to your assistant, open pages by voice and listen to answers, using your browser&apos;s built-in
          speech. Voice opens pages and fills in forms, but you always tap Save yourself: it never saves, changes
          or deletes anything.{" "}
          <InfoTip label="Voice forms" hi={GLOSSARY_HI.voiceForms}>
            {GLOSSARY.voiceForms}
          </InfoTip>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <AssistantNameForm />
        <VoiceHelpSwitch />

        <ul className="space-y-1 text-sm" aria-label="Voice support in this browser">
          <li>
            Speaking (microphone):{" "}
            <span className={cn("font-medium", mounted && !recognition && "text-muted-foreground")}>
              {!mounted ? "…" : recognition ? "supported" : "not supported in this browser (typing still works)"}
            </span>
          </li>
          <li>
            Listening (read aloud):{" "}
            <span className={cn("font-medium", mounted && !synthesis && "text-muted-foreground")}>
              {!mounted ? "…" : synthesis ? "supported" : "not supported in this browser"}
            </span>
          </li>
        </ul>

        <div className="space-y-2">
          <p id="voice-language-label" className="flex items-center gap-2 text-sm font-medium">
            Language
            <InfoTip label="Voice language" hi={GLOSSARY_HI.voiceLanguage}>
              {GLOSSARY.voiceLanguage}
            </InfoTip>
          </p>
          <div role="radiogroup" aria-labelledby="voice-language-label" className="flex flex-wrap gap-2">
            {VOICE_MODES.map(({ value, label, hint }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mounted && mode === value}
                disabled={!mounted}
                onClick={() => setMode(value)}
                title={hint}
                lang={value === "hi-IN" ? "hi" : undefined}
                className={choiceClass(mounted && mode === value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Auto (default) answers in the language you speak, English or Hindi, even when you mix them. Say “answer
            in English” or “हिंदी में बताओ” to switch for one answer. Symbols and numbers stay unchanged.
          </p>
        </div>

        {mounted && recognition && <HandsFreeSwitch />}

        <div className="flex items-start justify-between gap-4">
          <div>
            <label htmlFor="voice-speak-answers" className="text-sm font-medium">
              Speak answers automatically
            </label>
            <p className="text-xs text-muted-foreground">
              The voice assistant, and Copilot answers to questions you spoke, are read aloud. Dictated Copilot
              messages are never sent by themselves. Turn this off if you use a screen reader.
            </p>
          </div>
          <Switch
            id="voice-speak-answers"
            checked={mounted && speakAnswers}
            disabled={!mounted}
            onCheckedChange={(checked) => setSpeakAnswers(checked)}
          />
        </div>

        <div className="space-y-2">
          <p id="voice-rate-label" className="text-sm font-medium">
            Reading speed
          </p>
          <div role="radiogroup" aria-labelledby="voice-rate-label" className="flex flex-wrap gap-2">
            {SPEECH_RATES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mounted && rate === value}
                disabled={!mounted}
                onClick={() => setRate(value)}
                className={cn(choiceClass(mounted && rate === value), "tabular-nums")}
              >
                {value}×
              </button>
            ))}
          </div>
        </div>

        {mounted && synthesis && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Test the voice:</span>
            <ListenButton text={VOICE_SAMPLES[mode === "auto" ? "en-IN" : mode]} label="Play sample" />
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {VOICE_PRIVACY_NOTE} The microphone is used only after you tap a mic button. Try “Open portfolio”,
          “Search Apple” or “पोर्टफोलियो खोलो”.
        </p>
      </CardContent>
    </Card>
  );
}

function CurrencyCard() {
  const currency = useDisplayCurrency();
  const rates = useExchangeRates();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Display currency
          <InfoTip label="Display currency" hi={GLOSSARY_HI.currency}>
            {GLOSSARY.currency}
          </InfoTip>
        </CardTitle>
        <CardDescription>
          Every amount is shown in this currency, converted at today&apos;s rate. Stocks keep their own currency
          (USD for US, INR for NSE/BSE) in forms and records.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <CurrencyPicker variant="full" />
        {rates.isPending ? (
          <p className="text-xs text-muted-foreground">Loading exchange rates…</p>
        ) : rates.isError ? (
          <FormAlert messages={getApiErrorMessages(rates.error)} />
        ) : (
          <RatesAttribution currency={currency} rates={rates.data} />
        )}
      </CardContent>
    </Card>
  );
}

function HelpCard() {
  const startTour = useTourStore((s) => s.start);
  const checklistHidden = useAuthStore((s) => s.user?.checklistHidden ?? false);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string[]>([]);

  const toggleChecklist = async () => {
    setSaving(true);
    setError([]);

    try {
      await updateProfile({ checklistHidden: !checklistHidden });
    } catch (failure) {
      setError(getApiErrorMessages(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Help & tour</CardTitle>
        <CardDescription>Take the 1-minute tour again, or show or hide the dashboard checklist.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button onClick={startTour}>
            <Compass />
            Replay tour
          </Button>
          <Button variant="outline" onClick={toggleChecklist} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <ListChecks />}
            {checklistHidden ? "Show Get started checklist" : "Hide Get started checklist"}
          </Button>
        </div>
        <FormAlert messages={error} />
      </CardContent>
    </Card>
  );
}

export function SettingsView() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-3 sm:p-4 lg:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Profile, password, currency, appearance, help and your account.</p>
      </div>

      <ProfileCard />
      <PasswordCard />
      <CurrencyCard />
      <AppearanceCard />
      <VoiceCard />
      <HelpCard />
      <DeleteAccountCard />
    </div>
  );
}
