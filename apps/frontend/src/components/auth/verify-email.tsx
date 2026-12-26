"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { ROUTES } from "@/constants/routes";
import { getApiErrorMessages } from "@/lib/api";
import { takeLinkToken } from "@/lib/auth/link-token";
import { authService } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth.store";

type Result = { tone: "info" | "error"; messages: string[] };

async function verify(): Promise<Result> {
  const token = takeLinkToken();

  if (!token) {
    return { tone: "error", messages: ["This link is incomplete. Open it from the email again."] };
  }

  try {
    const { message } = await authService.verifyEmail(token);

    if (useAuthStore.getState().status === "authenticated") {
      await useAuthStore.getState().reloadUser().catch(() => undefined);
    }

    return { tone: "info", messages: [message] };
  } catch (error) {
    return { tone: "error", messages: getApiErrorMessages(error) };
  }
}

export function VerifyEmail() {
  const started = useRef(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    // A link works once: never send it twice (React Strict Mode).
    if (started.current) return;

    started.current = true;
    void verify().then(setResult);
  }, []);

  if (!result) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Checking your link…
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <FormAlert tone={result.tone} messages={result.messages} />
      <p className="text-center text-sm">
        <Link href={ROUTES.home} className="font-medium text-primary underline-offset-4 hover:underline">
          Open AstraQuant AI
        </Link>
      </p>
    </div>
  );
}
