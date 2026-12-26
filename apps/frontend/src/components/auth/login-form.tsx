"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/auth/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthVoiceGuide } from "@/components/voice/auth-voice-guide";
import { DictateButton } from "@/components/voice/dictate-button";
import { ROUTES } from "@/constants/routes";
import { getApiErrorMessages } from "@/lib/api";
import {
  loginSchema,
  type LoginFormInput,
  type LoginFormValues,
} from "@/lib/validations/auth";
import { useAuthStore } from "@/store/auth.store";

export function LoginForm() {
  const login = useAuthStore((state) => state.login);
  const sessionExpired = useAuthStore((state) => state.sessionExpired);
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput, unknown, LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerErrors([]);

    try {
      // On success the GuestGuard sends the user on to ?next or the dashboard.
      await login(values);
    } catch (error) {
      setServerErrors(getApiErrorMessages(error));
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {sessionExpired && serverErrors.length === 0 && (
        <FormAlert
          tone="info"
          messages={["Your session has expired. Please log in again."]}
        />
      )}

      <FormAlert messages={serverErrors} />

      <AuthVoiceGuide page="login" />

      <FormField id="email" label="Email" error={errors.email?.message}>
        <div className="flex gap-2">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            className="h-10"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            disabled={isSubmitting}
            {...register("email")}
          />
          <DictateButton
            label="Say your email"
            kind="email"
            onText={(email) => setValue("email", email, { shouldValidate: true })}
          />
        </div>
      </FormField>

      <FormField id="password" label="Password" error={errors.password?.message}>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="••••••••"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
          disabled={isSubmitting}
          {...register("password")}
        />
      </FormField>

      <p className="text-right text-sm">
        <Link
          href={ROUTES.forgotPassword}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </p>

      <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {isSubmitting ? "Logging in…" : "Log in"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        New to AstraQuant?{" "}
        <Link
          href={ROUTES.register}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
