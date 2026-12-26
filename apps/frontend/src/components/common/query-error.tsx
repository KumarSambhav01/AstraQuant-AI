"use client";

import { RotateCw } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessages } from "@/lib/api";

interface QueryErrorProps {
  error: unknown;
  onRetry: () => void;
  retrying?: boolean;
}

/** Error state for a failed query: backend message plus a retry button. */
export function QueryError({ error, onRetry, retrying }: QueryErrorProps) {
  return (
    <div className="space-y-3">
      <FormAlert messages={getApiErrorMessages(error)} />
      <Button variant="outline" onClick={onRetry} disabled={retrying}>
        <RotateCw className={retrying ? "animate-spin" : undefined} />
        Try again
      </Button>
    </div>
  );
}
