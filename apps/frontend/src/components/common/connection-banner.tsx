"use client";

import { useEffect } from "react";
import { WifiOff } from "lucide-react";

import { pingServer } from "@/lib/api";
import { queryClient } from "@/lib/query-client";
import { useConnectionStore } from "@/store/connection.store";

const PING_INTERVAL_MS = 5_000;

/**
 * Small banner while the backend is unreachable. It pings the server every
 * 5 s (and when the browser comes back online); once it answers, the banner
 * hides and every query that failed meanwhile is fetched again.
 */
export function ConnectionBanner() {
  const offline = useConnectionStore((state) => state.offline);

  useEffect(() => {
    if (!offline) return;

    let cancelled = false;

    const check = async () => {
      if (cancelled || !(await pingServer()) || cancelled) return;

      useConnectionStore.getState().setOffline(false);
      void queryClient.refetchQueries({
        type: "active",
        predicate: (query) => query.state.status === "error",
      });
    };

    const timer = setInterval(() => void check(), PING_INTERVAL_MS);
    const onOnline = () => void check();

    window.addEventListener("online", onOnline);

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [offline]);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-2 pointer-events-none"
    >
      <p className="pointer-events-auto flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 shadow-sm dark:bg-amber-950 dark:text-amber-200">
        <WifiOff className="size-3.5" aria-hidden />
        Reconnecting to the server…
      </p>
    </div>
  );
}
