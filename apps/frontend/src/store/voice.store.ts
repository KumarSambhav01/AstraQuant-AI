import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** A language answers are spoken in (speech synthesis / recognition). */
export type VoiceLanguage = "en-IN" | "en-US" | "hi-IN";

/** The setting: Auto (reply in the language of the question) or a fixed language. Mirrors backend AiReplyLanguage. */
export type VoiceMode = "auto" | VoiceLanguage;

export const VOICE_MODES: { value: VoiceMode; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "Replies in the language you speak · जिस भाषा में पूछें" },
  { value: "en-IN", label: "English", hint: "Always English" },
  { value: "hi-IN", label: "हिन्दी (Hindi)", hint: "हमेशा हिन्दी" },
];

/** Language the microphone listens in: Auto listens in hi-IN, which also hears English. */
export const recognitionLanguage = (mode: VoiceMode): VoiceLanguage => (mode === "auto" ? "hi-IN" : mode);

export const SPEECH_RATES = [0.75, 1, 1.25, 1.5] as const;

interface VoiceState {
  /** The setting (default Auto). */
  mode: VoiceMode;
  /**
   * The language voice texts are spoken and shown in now: the fixed setting,
   * or in Auto the language of the last reply (English at first).
   */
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
  setMode: (mode: VoiceMode) => void;
  /** A reply came back in this language (Auto follows it). */
  noteReplyLanguage: (language: VoiceLanguage | undefined) => void;
  /** Hands-free: answer when the assistant's name is heard. Off by default. */
  wakeWord: boolean;
  setWakeWord: (value: boolean) => void;
  setSpeakAnswers: (speakAnswers: boolean) => void;
  setRate: (rate: number) => void;
  markNoticeSeen: () => void;
  setSpeakNextCopilotAnswer: (value: boolean) => void;
}

/** Voice preferences, kept in this browser only (localStorage). */
export const useVoiceStore = create<VoiceState>()(
  persist(
    (set) => ({
      mode: "auto",
      language: "en-IN",
      wakeWord: false,
      speakAnswers: true,
      rate: 1,
      noticeSeen: false,
      copilotDraft: null,
      speakNextCopilotAnswer: false,
      copilotDictated: false,
      setCopilotDictated: (copilotDictated) => set({ copilotDictated }),
      setCopilotDraft: (copilotDraft) => set({ copilotDraft }),
      setMode: (mode) => set(mode === "auto" ? { mode } : { mode, language: mode }),
      noteReplyLanguage: (language) =>
        set((state) => (language && state.mode === "auto" && state.language !== language ? { language } : state)),
      setWakeWord: (wakeWord) => set({ wakeWord }),
      setSpeakAnswers: (speakAnswers) => set({ speakAnswers }),
      setRate: (rate) => set({ rate }),
      markNoticeSeen: () => set({ noticeSeen: true }),
      setSpeakNextCopilotAnswer: (speakNextCopilotAnswer) => set({ speakNextCopilotAnswer }),
    }),
    {
      name: "astraquant-voice",
      storage: createJSONStorage(() => localStorage),
      version: 3,
      // v1 had autoSend (replaced by speakAnswers in v2); v3 adds the Auto mode
      // (the default; a language picked on purpose before stays fixed) and hands-free.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<VoiceState> & { autoSend?: boolean };
        const language = old.language ?? "en-IN";

        return {
          mode: language === "en-IN" ? "auto" : language,
          language,
          rate: old.rate ?? 1,
          noticeSeen: old.noticeSeen ?? false,
          speakAnswers: version < 2 ? true : (old.speakAnswers ?? true),
          wakeWord: false,
        } as VoiceState;
      },
      partialize: ({ mode, language, speakAnswers, rate, noticeSeen, wakeWord }) => ({
        mode,
        language,
        speakAnswers,
        rate,
        noticeSeen,
        wakeWord,
      }),
    },
  ),
);
