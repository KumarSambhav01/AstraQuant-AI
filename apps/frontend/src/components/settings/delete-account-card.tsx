"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/auth/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getApiErrorMessages } from "@/lib/api";
import {
  deleteAccountSchema,
  type DeleteAccountFormInput,
  type DeleteAccountFormValues,
} from "@/lib/validations/auth";
import { useAuthStore } from "@/store/auth.store";

export function DeleteAccountCard() {
  const deleteAccount = useAuthStore((state) => state.deleteAccount);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors: fieldErrors, isSubmitting },
  } = useForm<DeleteAccountFormInput, unknown, DeleteAccountFormValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: "" },
  });

  const onOpenChange = (next: boolean) => {
    if (isSubmitting) return;

    setOpen(next);
    setErrors([]);
    reset();
  };

  const onSubmit = async ({ password }: DeleteAccountFormValues) => {
    setErrors([]);

    try {
      // On success the AuthGuard sends the signed-out user to the login page.
      await deleteAccount(password);
    } catch (error) {
      setErrors(getApiErrorMessages(error));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Removes your account, watchlist, portfolio, alerts, chats and documents for good.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="destructive" onClick={() => onOpenChange(true)}>
          Delete my account
        </Button>
      </CardContent>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Delete your account?</DialogTitle>
              <DialogDescription>
                All your data is deleted now and can’t be brought back. Enter your password to continue.
              </DialogDescription>
            </DialogHeader>

            <FormAlert messages={errors} />

            <FormField id="delete-password" label="Password" error={fieldErrors.password?.message}>
              <PasswordInput
                id="delete-password"
                autoComplete="current-password"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "delete-password-error" : undefined}
                disabled={isSubmitting}
                {...register("password")}
              />
            </FormField>

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" disabled={isSubmitting} />}>
                Cancel
              </DialogClose>
              <Button type="submit" variant="destructive" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="animate-spin" />}
                Delete forever
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
