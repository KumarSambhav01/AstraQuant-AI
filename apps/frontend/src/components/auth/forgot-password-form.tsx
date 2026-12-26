"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { BackToLogin } from "@/components/auth/back-to-login";
import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessages } from "@/lib/api";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormInput,
  type ForgotPasswordFormValues,
} from "@/lib/validations/auth";
import { authService } from "@/services/auth.service";

export function ForgotPasswordForm() {
  const [errors, setErrors] = useState<string[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors: fieldErrors, isSubmitting },
  } = useForm<ForgotPasswordFormInput, unknown, ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
  });

  const onSubmit = async ({ email }: ForgotPasswordFormValues) => {
    setErrors([]);

    try {
      setSent((await authService.forgotPassword(email)).message);
    } catch (error) {
      setErrors(getApiErrorMessages(error));
    }
  };

  if (sent) {
    return (
      <div className="space-y-5">
        <FormAlert
          tone="info"
          messages={[`${sent} It works for 1 hour. If you can't find it, look in your spam folder.`]}
        />
        <BackToLogin />
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormAlert messages={errors} />

      <FormField id="email" label="Email" error={fieldErrors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          className="h-10"
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
          disabled={isSubmitting}
          {...register("email")}
        />
      </FormField>

      <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {isSubmitting ? "Sending…" : "Send reset link"}
      </Button>

      <BackToLogin />
    </form>
  );
}
