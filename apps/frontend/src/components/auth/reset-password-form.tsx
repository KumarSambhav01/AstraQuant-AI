"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { BackToLogin } from "@/components/auth/back-to-login";
import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/auth/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { getApiErrorMessages } from "@/lib/api";
import { takeLinkToken } from "@/lib/auth/link-token";
import {
  resetPasswordSchema,
  type ResetPasswordFormInput,
  type ResetPasswordFormValues,
} from "@/lib/validations/auth";
import { authService } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth.store";

export function ResetPasswordForm() {
  const token = useRef<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors: fieldErrors, isSubmitting },
  } = useForm<ResetPasswordFormInput, unknown, ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
    mode: "onTouched",
  });

  useEffect(() => {
    token.current ??= takeLinkToken();
  }, []);

  const onSubmit = async ({ newPassword }: ResetPasswordFormValues) => {
    setErrors([]);

    if (!token.current) {
      setErrors(["This link is incomplete. Open it from the email again, or ask for a new one."]);
      return;
    }

    try {
      const { message } = await authService.resetPassword({ token: token.current, newPassword });

      setDone(message);
      // The server ended every session, including one in this browser.
      if (useAuthStore.getState().status === "authenticated") useAuthStore.getState().logout();
    } catch (error) {
      setErrors(getApiErrorMessages(error));
    }
  };

  if (done) {
    return (
      <div className="space-y-5">
        <FormAlert tone="info" messages={[done]} />
        <BackToLogin />
      </div>
    );
  }

  const fieldProps = (id: keyof ResetPasswordFormInput) => ({
    id,
    autoComplete: "new-password",
    "aria-invalid": Boolean(fieldErrors[id]),
    "aria-describedby": fieldErrors[id] ? `${id}-error` : undefined,
    disabled: isSubmitting,
  });

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)} className="space-y-5">
      <FormAlert messages={errors} />

      <FormField id="newPassword" label="New password" error={fieldErrors.newPassword?.message}>
        <PasswordInput {...fieldProps("newPassword")} placeholder="At least 8 characters" {...register("newPassword")} />
      </FormField>

      <FormField id="confirmPassword" label="Confirm new password" error={fieldErrors.confirmPassword?.message}>
        <PasswordInput {...fieldProps("confirmPassword")} placeholder="Repeat the new password" {...register("confirmPassword")} />
      </FormField>

      <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {isSubmitting ? "Saving…" : "Save new password"}
      </Button>

      {errors.length > 0 && (
        <p className="text-center text-sm">
          <Link href={ROUTES.forgotPassword} className="font-medium text-primary underline-offset-4 hover:underline">
            Ask for a new link
          </Link>
        </p>
      )}
    </form>
  );
}
