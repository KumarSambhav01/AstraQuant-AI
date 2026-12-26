"use client";

import type { ReactNode } from "react";
import { CircleHelp } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useVoiceStore } from "@/store/voice.store";

interface InfoTipProps {
  /** What the tip explains, for the button's accessible name ("What is Beta?"). */
  label: string;
  children: ReactNode;
  /** The same in Hindi; shown under the English when the voice language is Hindi. */
  hi?: string;
  className?: string;
}

/** A small "?" that opens a plain-words explanation. Click/tap based, so it works on touch screens. */
export function InfoTip({ label, children, hi, className }: InfoTipProps) {
  const hindi = useVoiceStore((s) => s.language === "hi-IN");

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`What is ${label}?`}
            className={cn(
              // 16 px icon, 44 px tap area (the ::after extends the hit box without moving layout).
              "relative inline-flex size-4 shrink-0 items-center justify-center rounded-full align-middle after:absolute after:-inset-3.5 after:content-[''] text-muted-foreground transition-colors duration-150 hover:text-primary focus-visible:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
              className,
            )}
            onClick={(event) => event.stopPropagation()}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 text-xs leading-relaxed font-normal normal-case tracking-normal">
        <p className="mb-1 text-sm font-medium text-foreground">{label}</p>
        <p className="text-muted-foreground">{children}</p>
        {hi && hindi && (
          <p lang="hi" className="mt-1.5 border-t pt-1.5 text-muted-foreground">
            {hi}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
