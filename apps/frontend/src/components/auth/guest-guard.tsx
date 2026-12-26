"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { FullScreenLoader } from "@/components/auth/full-screen-loader";
import { getSafeRedirect } from "@/constants/routes";
import { useAuthStore } from "@/store/auth.store";

/** Renders /login and /register only for signed-out users; others go to ?next or the dashboard. */
export function GuestGuard({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const router = useRouter();
  const next = useSearchParams().get("next");

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(getSafeRedirect(next));
    }
  }, [status, next, router]);

  if (status !== "unauthenticated") {
    return <FullScreenLoader />;
  }

  return children;
}
