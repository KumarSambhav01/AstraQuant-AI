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
  registerSchema,
  type RegisterFormInput,
  type RegisterFormValues,
} from "@/lib/validations/auth";
import { useAuthStore } from "@/store/auth.store";

export function RegisterForm() {
  const registerAccount = useAuthStore((state) => state.register);
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput, unknown, RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
    mode: "onTouched",
  });

  const onSubmit = async ({ name, email, password }: RegisterFormValues) => {
    setServerErrors([]);

    try {
      await registerAccount({ name, email, password });
    } catch (error) {
      setServerErrors(getApiErrorMessages(error));
    }
  };

  const fieldProps = (id: keyof RegisterFormInput) => ({
    id,
    "aria-invalid": Boolean(errors[id]),
    "aria-describedby": errors[id] ? `${id}-error` : undefined,
    disabled: isSubmitting,
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormAlert messages={serverErrors} />

      <AuthVoiceGuide page="register" />

      <FormField id="name" label="Full name" error={errors.name?.message}>
        <div className="flex gap-2">
          <Input
            {...fieldProps("name")}
            autoComplete="name"
            placeholder="Ada Lovelace"
            className="h-10"
            {...register("name")}
          />
          <DictateButton
            label="Say your name"
            kind="name"
            onText={(name) => setValue("name", name, { shouldValidate: true })}
          />
        </div>
      </FormField>

      <FormField id="email" label="Email" error={errors.email?.message}>
        <div className="flex gap-2">
          <Input
            {...fieldProps("email")}
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            className="h-10"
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
          {...fieldProps("password")}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          {...register("password")}
        />
      </FormField>

      <FormField
        id="confirmPassword"
        label="Confirm password"
        error={errors.confirmPassword?.message}
      >
        <PasswordInput
          {...fieldProps("confirmPassword")}
          autoComplete="new-password"
          placeholder="Repeat your password"
          {...register("confirmPassword")}
        />
      </FormField>

      <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {isSubmitting ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={ROUTES.login}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
