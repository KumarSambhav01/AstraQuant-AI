"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AssistantOrb } from "@/components/voice/assistant-orb";
import { ROUTES } from "@/constants/routes";
import { COPILOT_MESSAGE_MAX_LENGTH } from "@/lib/validations/ai";
import { useVoiceStore } from "@/store/voice.store";

const QUESTIONS = [
  "How is my portfolio doing today?",
  "What is my biggest risk?",
  "How are the stocks on my watchlist moving?",
];

/** Ask the Copilot from the dashboard: the question arrives there filled in, ready to check and send. */
export function CopilotCard() {
  const router = useRouter();
  const [text, setText] = useState("");

  const open = (question: string) => {
    useVoiceStore.getState().setCopilotDraft(question.trim() || null);
    router.push(ROUTES.copilot);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    open(text);
  };

  return (
    <section
      aria-labelledby="copilot-card-title"
      className="relative isolate animate-enter overflow-hidden rounded-2xl bg-card p-4 ring-1 ring-primary/25"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklch,var(--primary)_24%,transparent),transparent)]"
      />
      <div className="flex flex-col items-center pt-2 text-center">
        <AssistantOrb state="idle" className="size-14" />
        <h2 id="copilot-card-title" className="mt-3 text-section font-semibold tracking-tight">
          Ask your AI Copilot
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">It reads your portfolio, watchlist and live prices.</p>
      </div>

      <ul className="mt-4 space-y-1.5">
        {QUESTIONS.map((question) => (
          <li key={question}>
            <button
              type="button"
              onClick={() => open(question)}
              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-left text-sm ring-1 ring-border transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11"
            >
              {question}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="relative mt-3">
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={COPILOT_MESSAGE_MAX_LENGTH}
          aria-label="Your question for the Copilot"
          placeholder="Ask a question…"
          className="h-11 rounded-xl pr-12"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Open in Copilot"
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg pointer-coarse:right-0"
        >
          <ArrowUp />
        </Button>
      </form>
    </section>
  );
}
