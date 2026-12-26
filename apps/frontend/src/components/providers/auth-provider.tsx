"use client";

import { useEffect, type ReactNode } from "react";

import { setSessionExpiredHandler } from "@/lib/api";
import { REFRESH_TOKEN_KEY } from "@/lib/auth/token-storage";
import { useAuthStore } from "@/store/auth.store";

/** Restores the session once on load and keeps tabs in sync on logout. */
export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const { initialize, expireSession, signOutLocally } =
      useAuthStore.getState();

    setSessionExpiredHandler(expireSession);
    void initialize();

    const onStorage = (event: StorageEvent) => {
      const cleared =
        event.key === null ||
        (event.key === REFRESH_TOKEN_KEY && event.newValue === null);

      if (cleared && useAuthStore.getState().status === "authenticated") {
        signOutLocally();
      }
    };

    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener("storage", onStorage);
      setSessionExpiredHandler(null);
    };
  }, []);

  return children;
}
