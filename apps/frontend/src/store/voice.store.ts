import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Mirrors backend AiReplyLanguage; also the speech recognition / synthesis language. */
export type VoiceLanguage = "en-IN" | "en-US" | "hi-IN";

export const VOICE_LANGUAGES: { value: VoiceLanguage; label: string }[] = [
  { value: "en-IN", label: "English (India)" },
  { value: "en-US", label: "English (US)" },
  { value: "hi-IN", label: "हिन्दी (Hindi)" },
];

export const SPEECH_RATES = [0.75, 1, 1.25, 1.5] as const;

interface VoiceState {
  language: VoiceLanguage;
  /** Read voice-assistant answers (and answers to dictated Copilot messages) aloud. On by default. */
  speakAnswers: boolean;
  /** Reading speed for "Listen". */
  rate: number;
  /** The one-line "your browser may send your voice online" note was shown. */
  noticeSeen: boolean;
  /** A spoken question handed to the Copilot input (prefilled, never sent automatically). Not saved. */
  copilotDraft: string | null;
  /** The next Copilot answer is read aloud (its question was dictated). Not saved. */
  speakNextCopilotAnswer: boolean;
  /** The Copilot box holds dictated words (its answer may be read aloud). Not saved. */
  copilotDictated: boolean;
  setCopilotDictated: (value: boolean) => void;
  setCopilotDraft: (draft: string | null) => void;
  setLanguage: (language: VoiceLanguage) => void;
  setSpeakAnswers: (speakAnswers: boolean) => void;
  setRate: (rate: number) => void;
  markNoticeSeen: () => void;
  setSpeakNextCopilotAnswer: (value: boolean) => void;
}

/** Voice preferences, kept in this browser only (localStorage). */
export const useVoiceStore = create<VoiceState>()(
  persist(
    (set) => ({
      language: "en-IN",
      speakAnswers: true,
      rate: 1,
      noticeSeen: false,
      copilotDraft: null,
      speakNextCopilotAnswer: false,
      copilotDictated: false,
      setCopilotDictated: (copilotDictated) => set({ copilotDictated }),
      setCopilotDraft: (copilotDraft) => set({ copilotDraft }),
      setLanguage: (language) => set({ language }),
      setSpeakAnswers: (speakAnswers) => set({ speakAnswers }),
      setRate: (rate) => set({ rate }),
      markNoticeSeen: () => set({ noticeSeen: true }),
      setSpeakNextCopilotAnswer: (speakNextCopilotAnswer) => set({ speakNextCopilotAnswer }),
    }),
    {
      name: "astraquant-voice",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // v1 had autoSend (dictated Copilot messages sent at once); it is replaced by speakAnswers.
      migrate: (persisted) => {
        const old = (persisted ?? {}) as Partial<VoiceState> & { autoSend?: boolean };

        return {
          language: old.language ?? "en-IN",
          rate: old.rate ?? 1,
          noticeSeen: old.noticeSeen ?? false,
          speakAnswers: true,
        } as VoiceState;
      },
      partialize: ({ language, speakAnswers, rate, noticeSeen }) => ({
        language,
        speakAnswers,
        rate,
        noticeSeen,
      }),
    },
  ),
);
