"use client";

import { useEffect, useState } from "react";

import { SAVED_EVENT } from "@/lib/celebrate";

/**
 * A short success animation after a save: a ring and tick draw, then fade
 * (about 1.6 s, CSS only; still with reduced motion). Mounted once in the
 * shell; screen readers hear the message once.
 */
export function SaveCelebration() {
  const [shown, setShown] = useState<{ id: number; message: string } | null>(null);

  useEffect(() => {
    let timer = 0;
    const onSaved = (event: Event) => {
      const message = (event as CustomEvent<string>).detail || "Saved";

      window.clearTimeout(timer);
      setShown({ id: Date.now(), message });
      timer = window.setTimeout(() => setShown(null), 1600);
    };

    window.addEventListener(SAVED_EVENT, onSaved);

    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none">
      {shown && (
        <div
          key={shown.id}
          className="success-pop fixed left-1/2 z-[70] flex items-center gap-2 rounded-full bg-popover py-2 pr-4 pl-2 text-sm font-medium text-popover-foreground elevation-lift ring-1 ring-border"
          style={{ bottom: "calc(var(--app-bottom) + 5.5rem)" }}
        >
          <svg viewBox="0 0 28 28" className="success-check size-7 text-gain" fill="none" aria-hidden>
            <circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="2" className="opacity-90" />
            <path d="M8.5 14.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {shown.message}
        </div>
      )}
    </div>
  );
}
