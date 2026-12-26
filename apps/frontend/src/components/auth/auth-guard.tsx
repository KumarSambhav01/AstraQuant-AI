"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { FullScreenLoader } from "@/components/auth/full-screen-loader";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/store/auth.store";

/** Renders app pages only for signed-in users; others go to /login?next=<page>. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      const next =
        pathname && pathname !== ROUTES.home
          ? `?next=${encodeURIComponent(pathname)}`
          : "";

      router.replace(`${ROUTES.login}${next}`);
    }
  }, [status, pathname, router]);

  if (status !== "authenticated") {
    return <FullScreenLoader />;
  }

  return children;
}
