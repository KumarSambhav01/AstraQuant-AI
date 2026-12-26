"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Page-level error boundary: a crash in one page keeps the sidebar and navbar
 * working and offers "Try again" instead of a blank screen.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
      <Card>
        <CardContent className="flex flex-col items-center py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-destructive/10">
            <AlertTriangle className="size-5 text-destructive" aria-hidden />
          </div>
          <p className="mt-4 font-medium">This page ran into a problem</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            The rest of the app still works. Try loading the page again.
          </p>
          <Button variant="outline" className="mt-6" onClick={reset}>
            <RotateCw />
            Try again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
