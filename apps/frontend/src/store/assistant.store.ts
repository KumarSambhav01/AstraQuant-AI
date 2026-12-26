import { create } from "zustand";

import type { VoiceFormKind } from "@/lib/voice/voice-commands";
import type { VoiceHistoryItem } from "@/types/ai";

/** Exchanges kept for follow-up questions ("and what about yesterday?"). */
export const ASSISTANT_HISTORY_EXCHANGES = 3;

/** What the first sentence said, with the company already resolved to a ticker. */
export interface VoiceFormPrefill {
  symbol?: string;
  /** Company name to read back ("Apple Inc"). */
  companyName?: string;
  type?: "BUY" | "SELL";
  quantity?: string;
  price?: string;
  direction?: "above" | "below";
}

export interface VoiceFormRequest {
  id: number;
  form: VoiceFormKind;
  prefill: VoiceFormPrefill;
  /** Requests older than a few seconds are ignored (the page never opened the form). */
  at: number;
}

const REQUEST_TTL_MS = 15_000;

interface AssistantState {
  /** Last 3 exchanges, oldest first. In memory only (gone on reload or log-out). */
  history: VoiceHistoryItem[];
  /** A form the assistant asked a page to open and fill in by voice. */
  formRequest: VoiceFormRequest | null;
  /** A form is being filled in by voice right now (the floating mic steps aside). */
  formFilling: boolean;
  pushExchange: (question: string, answer: string) => void;
  clearHistory: () => void;
  requestForm: (form: VoiceFormKind, prefill: VoiceFormPrefill) => void;
  /** Hands the pending request to the form that can serve it (once). */
  takeFormRequest: (form: VoiceFormKind, accept?: (request: VoiceFormRequest) => boolean) => VoiceFormRequest | null;
  setFormFilling: (filling: boolean) => void;
}

let nextId = 1;

export const useAssistantStore = create<AssistantState>()((set, get) => ({
  history: [],
  formRequest: null,
  formFilling: false,
  pushExchange: (question, answer) =>
    set(({ history }) => ({
      history: [
        ...history,
        { role: "user" as const, content: question.slice(0, 1000) },
        { role: "assistant" as const, content: answer.slice(0, 1000) },
      ].slice(-ASSISTANT_HISTORY_EXCHANGES * 2),
    })),
  clearHistory: () => set({ history: [] }),
  requestForm: (form, prefill) => set({ formRequest: { id: nextId++, form, prefill, at: Date.now() } }),
  takeFormRequest: (form, accept) => {
    const request = get().formRequest;

    if (!request || request.form !== form) return null;
    if (Date.now() - request.at > REQUEST_TTL_MS) {
      set({ formRequest: null });
      return null;
    }
    if (accept && !accept(request)) return null;

    set({ formRequest: null });

    return request;
  },
  setFormFilling: (formFilling) => set({ formFilling }),
}));
