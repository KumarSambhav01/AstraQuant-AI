"use client";

import { useEffect, useRef, useState } from "react";

const DURATION_MS = 250;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface CountUpProps {
  value: number;
  format: (value: number) => string;
}

/**
 * A brief (250 ms) count-up from 0 on first show. The final text reserves the
 * space, so nothing shifts; screen readers only get the final value; reduced
 * motion shows it at once.
 */
export function CountUp({ value, format }: CountUpProps) {
  const [shown, setShown] = useState<number | null>(null);
  const played = useRef(false);

  useEffect(() => {
    if (played.current || !Number.isFinite(value) || value === 0 || prefersReducedMotion()) return;

    played.current = true;

    let frame = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - (1 - progress) ** 3;

      setShown(progress < 1 ? value * eased : null);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  const final = format(value);

  if (shown === null) return <span className="whitespace-nowrap tabular-nums">{final}</span>;

  return (
    <span className="relative inline-block whitespace-nowrap tabular-nums">
      <span className="sr-only">{final}</span>
      <span aria-hidden className="invisible">
        {final}
      </span>
      <span aria-hidden className="absolute inset-y-0 right-0 whitespace-nowrap">
        {format(shown)}
      </span>
    </span>
  );
}
