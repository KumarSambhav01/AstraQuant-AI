"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { FullScreenLoader } from "@/components/auth/full-screen-loader";
import { EMAIL_LINK_ROUTES, getSafeRedirect } from "@/constants/routes";
import { useAuthStore } from "@/store/auth.store";

/** Renders the sign-in pages only for signed-out users; others go to ?next or the dashboard. Email links always open. */
export function GuestGuard({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const router = useRouter();
  const next = useSearchParams().get("next");
  const open = EMAIL_LINK_ROUTES.includes(usePathname());

  useEffect(() => {
    if (status === "authenticated" && !open) {
      router.replace(getSafeRedirect(next));
    }
  }, [status, next, open, router]);

  if (status !== "unauthenticated" && !open) {
    return <FullScreenLoader />;
  }

  return children;
}
