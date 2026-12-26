"use client";

import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Compass, ListChecks, Loader2, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { FormAlert } from "@/components/auth/form-alert";
import { CurrencyPicker } from "@/components/currency/currency-picker";
import { RatesAttribution } from "@/components/currency/rates-attribution";
import { useDisplayCurrency, useExchangeRates } from "@/hooks/use-money";
import { FormField } from "@/components/auth/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiErrorMessages } from "@/lib/api";
import { changeThemeSmoothly } from "@/lib/theme-transition";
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

function CurrencyCard() {
  const currency = useDisplayCurrency();
  const rates = useExchangeRates();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Display currency</CardTitle>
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
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Profile, password, currency, appearance and help.</p>
      </div>

      <ProfileCard />
      <PasswordCard />
      <CurrencyCard />
      <AppearanceCard />
      <HelpCard />
    </div>
  );
}
