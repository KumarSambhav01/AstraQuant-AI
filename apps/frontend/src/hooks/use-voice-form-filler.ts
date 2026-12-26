"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { speechPlayer, type SpeakOutcome } from "@/lib/voice/speech-player";
import { parseSpokenNumber } from "@/lib/voice/spoken-number";
import { FORM_TEXT, bilingual, speechFor, type Bilingual } from "@/lib/voice/hindi";
import { resolveCompany } from "@/lib/voice/voice-talk";
import { useAssistantStore, type VoiceFormPrefill, type VoiceFormRequest } from "@/store/assistant.store";
import { useVoiceStore } from "@/store/voice.store";
import type { VoiceFormKind } from "@/lib/voice/voice-commands";

const PLAYER_ID = "voice-form";
/** Tries per question before the user is asked to type the answer instead. */
const MAX_TRIES = 3;
// English, Hindi, Hinglish ("ruko") and English heard in Devanagari ("कैंसल", "बाय").
const CANCEL = /^(?:stop|cancel|quit|exit|never mind|ruko|band karo|रुको|बंद करो|रद्द करो|कैंसल|स्टॉप)$/i;

export type FillPhase = "idle" | "speaking" | "listening" | "checking" | "waiting" | "review" | "manual";

/** What a spoken answer became: the form value and how to say it back. */
export interface ParsedAnswer {
  value: string;
  /** Read back, e.g. "Apple Inc, AAPL". */
  spoken?: string;
}

/** One question the assistant asks, for one form field. */
export interface FillStep {
  field: string;
  question: { en: string; hi: string };
  /** Whether the form still needs this value. */
  isMissing: (values: Record<string, string>) => boolean;
  parse: (spoken: string, signal: AbortSignal) => Promise<ParsedAnswer | null>;
}

interface Options {
  form: VoiceFormKind;
  steps: FillStep[];
  getValues: () => Record<string, string>;
  /** Sets one real form field (with validation). */
  setValue: (field: string, value: string) => void;
  /** The form's own validation message for a field, or null. */
  validateField: (field: string) => Promise<string | null>;
  /** Everything filled in, in one sentence (English and Hindi). */
  summary: (values: Record<string, string>, names: Record<string, string>) => { en: string; hi: string };
  /** Prefill from the first sentence → form field values. */
  prefillValues: (prefill: VoiceFormPrefill) => Record<string, string>;
  /** Moves focus to the form's big Save button (the user must tap it). */
  focusSave: () => void;
}

// --------------------------------------------------------------- parsers

const BUY = /\b(?:buy|bought|purchase|purchased|bye|kharid\w*|khareed\w*)\b|खरीद|बाय|बॉट/i;
const SELL = /\b(?:sell|sold|cell|bech\w*)\b|बेच|सेल|सोल्ड/i;
const ABOVE = /\b(?:above|over|up|rises?|higher|more|upar|zyada|jyada)\b|ऊपर|ज़?्यादा|अबव|(?:^|\s)अप(?:\s|$)/i;
const BELOW = /\b(?:below|under|down|falls?|drops?|lower|less|neeche|niche|kam)\b|नीचे|कम|गिर|बिलो|डाउन/i;

export const parseNumberAnswer = async (spoken: string): Promise<ParsedAnswer | null> => {
  const value = parseSpokenNumber(spoken);

  return value ? { value } : null;
};

export const parseBuySell = async (spoken: string): Promise<ParsedAnswer | null> => {
  const buy = BUY.test(spoken);
  const sell = SELL.test(spoken);

  if (buy === sell) return null;

  return buy ? { value: "BUY", spoken: "buy" } : { value: "SELL", spoken: "sell" };
};

export const parseDirection = async (spoken: string): Promise<ParsedAnswer | null> => {
  const above = ABOVE.test(spoken);
  const below = BELOW.test(spoken);

  if (above === below) return null;

  return above ? { value: "above", spoken: "above" } : { value: "below", spoken: "below" };
};

export const parseCompany = async (spoken: string, signal: AbortSignal): Promise<ParsedAnswer | null> => {
  try {
    const match = await resolveCompany(spoken, signal);

    return match ? { value: match.symbol, spoken: `${match.name}, ${match.symbol}` } : null;
  } catch {
    return null;
  }
};

// ------------------------------------------------------------------ hook

/**
 * Fills a real form by voice: asks for one missing detail at a time, puts
 * each answer in the form (with its own validation), reads errors aloud and
 * finally reads everything back. It never submits: the user taps Save.
 */
export function useVoiceFormFiller(options: Options) {
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<FillPhase>("idle");
  /** What the assistant said: English, plus Hindi (when the voice language is Hindi). */
  const [prompt, setPrompt] = useState<{ en: string; hi: string | null }>({ en: "", hi: null });
  const [noVoice, setNoVoice] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const optionsRef = useRef(options);
  const activeRef = useRef(false);
  const stepRef = useRef<FillStep | null>(null);
  const triesRef = useRef(0);
  const namesRef = useRef<Record<string, string>>({});
  const abortRef = useRef<AbortController | null>(null);
  const listenRef = useRef<() => void>(() => undefined);
  const stopRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    optionsRef.current = options;
  });

  /** The last parts said, for "Tap to listen". */
  const partsRef = useRef<Bilingual[]>([]);

  /**
   * Says the parts in order. In Hindi each part is said in Hindi when the
   * translation file has it, otherwise in English with an English voice.
   */
  const sayParts = useCallback(async (parts: Bilingual[]): Promise<SpeakOutcome> => {
    const voice = useVoiceStore.getState();
    let outcome: SpeakOutcome = "ended";

    for (const part of parts) {
      const spoken = speechFor(part, voice.language);

      outcome = await speechPlayer.speak(PLAYER_ID, spoken.text, spoken.language, voice.rate);
      if (outcome !== "ended") break;
    }

    return outcome;
  }, []);

  const talk = useCallback(
    async (parts: Bilingual[]): Promise<SpeakOutcome | "off"> => {
      const hindi = useVoiceStore.getState().language === "hi-IN";

      partsRef.current = parts;
      setPrompt({
        en: parts.map((part) => part.en).join(" "),
        hi: hindi ? parts.map((part) => part.hi ?? part.en).join(" ") : null,
      });
      setBlocked(false);

      if (!useVoiceStore.getState().speakAnswers) return "off";

      setPhase("speaking");
      const outcome = await sayParts(parts);

      if (outcome === "no-voice") setNoVoice(true);
      if (outcome === "blocked") setBlocked(true);

      return outcome;
    },
    [sayParts],
  );

  /** Asks the current question and, once it has been said, listens for the answer. */
  const ask = useCallback(
    async (step: FillStep, prefix: Bilingual | null = null) => {
      stepRef.current = step;

      const outcome = await talk(prefix ? [prefix, step.question] : [step.question]);

      if (!activeRef.current || stepRef.current !== step) return;

      if (outcome === "stopped" || outcome === "blocked") {
        setPhase("waiting");
        return;
      }

      // Never listen while speaking: we only get here once the question has been read.
      listenRef.current();
    },
    [talk],
  );

  const review = useCallback(async () => {
    stepRef.current = null;

    const { getValues, summary, focusSave } = optionsRef.current;
    focusSave();
    await talk([summary(getValues(), namesRef.current), FORM_TEXT.checkAndSave]);
    if (activeRef.current) setPhase("review");
  }, [talk]);

  const next = useCallback(async () => {
    if (!activeRef.current) return;

    const { steps, getValues } = optionsRef.current;
    const values = getValues();
    const step = steps.find((candidate) => candidate.isMissing(values));

    triesRef.current = 0;

    if (step) await ask(step);
    else await review();
  }, [ask, review]);

  const retry = useCallback(
    async (step: FillStep, reason: Bilingual) => {
      triesRef.current += 1;

      if (triesRef.current >= MAX_TRIES) {
        await talk([reason, FORM_TEXT.typeInstead]);
        if (activeRef.current) setPhase("manual");
        return;
      }

      await ask(step, reason);
    },
    [ask, talk],
  );

  const onHeard = useCallback(
    async (spoken: string) => {
      const step = stepRef.current;
      if (!activeRef.current || !step) return;

      const text = spoken.trim();
      if (!text) {
        setPhase("waiting");
        return;
      }

      if (CANCEL.test(text.replace(/[.!?।]/g, ""))) {
        stopRef.current();
        return;
      }

      setPhase("checking");
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const parsed = await step.parse(text, controller.signal);

      if (!activeRef.current || controller.signal.aborted) return;

      if (!parsed) {
        await retry(step, FORM_TEXT.sorry(text));
        return;
      }

      const { setValue, validateField } = optionsRef.current;

      setValue(step.field, parsed.value);
      if (parsed.spoken) namesRef.current = { ...namesRef.current, [step.field]: parsed.spoken };

      const error = await validateField(step.field);

      if (!activeRef.current) return;

      if (error) {
        // The form's own (English) validation message, said in Hindi from the translation file.
        await retry(step, bilingual(error));
        return;
      }

      await next();
    },
    [next, retry],
  );

  const recognition = useSpeechRecognition({
    onEnd: (finalText) => void onHeard(finalText),
  });

  useEffect(() => {
    listenRef.current = () => {
      setPhase("listening");
      recognition.start();
    };
  }, [recognition]);

  const stop = useCallback(() => {
    activeRef.current = false;
    stepRef.current = null;
    abortRef.current?.abort();
    recognition.stop();
    if (speechPlayer.getSnapshot().ownerId === PLAYER_ID) speechPlayer.stop();
    setActive(false);
    setPhase("idle");
    setPrompt({ en: "", hi: null });
    useAssistantStore.getState().setFormFilling(false);
  }, [recognition]);

  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);

  /** Starts filling: applies what the first sentence said, then asks for the rest. */
  const start = useCallback(
    async (request: VoiceFormRequest) => {
      const { prefillValues, setValue } = optionsRef.current;

      activeRef.current = true;
      namesRef.current = request.prefill.companyName && request.prefill.symbol
        ? { symbol: `${request.prefill.companyName}, ${request.prefill.symbol}` }
        : {};
      setActive(true);
      setNoVoice(false);
      useAssistantStore.getState().setFormFilling(true);

      for (const [field, value] of Object.entries(prefillValues(request.prefill))) {
        if (value) setValue(field, value);
      }

      await next();
    },
    [next],
  );

  /** The mic in the panel: answer now (stops our speech first), or stop listening. */
  const answer = useCallback(() => {
    if (recognition.listening) {
      recognition.stop();
      return;
    }

    if (!stepRef.current) {
      void next();
      return;
    }

    setPhase("listening");
    recognition.start();
  }, [next, recognition]);

  /** Server errors after the user tapped Save, read aloud. */
  const readErrors = useCallback(
    (messages: string[]) => {
      // Each message in Hindi when the translation file has it.
      if (activeRef.current && messages.length) void talk(messages.map(bilingual));
    },
    [talk],
  );

  /** "Tap to listen" after the browser blocked speech. */
  const replay = useCallback(() => {
    speechPlayer.clearBlocked();
    setBlocked(false);
    void sayParts(partsRef.current);
  }, [sayParts]);

  // Leaving the form (dialog closed, page changed) ends voice filling.
  useEffect(
    () => () => {
      if (activeRef.current) {
        activeRef.current = false;
        useAssistantStore.getState().setFormFilling(false);
        if (speechPlayer.getSnapshot().ownerId === PLAYER_ID) speechPlayer.stop();
      }
    },
    [],
  );

  return {
    active,
    phase: recognition.listening ? ("listening" as const) : phase,
    prompt,
    live: recognition.listening ? [recognition.finalText, recognition.interim].filter(Boolean).join(" ") : "",
    error: recognition.error,
    noVoice,
    blocked,
    start,
    stop,
    answer,
    readErrors,
    replay,
  };
}

export type VoiceFormFiller = ReturnType<typeof useVoiceFormFiller>;

/**
 * Hands a pending assistant request for this form to `onRequest` (once).
 * Runs after mount and whenever a new request arrives.
 */
export function useVoiceFormRequest(
  form: VoiceFormKind,
  onRequest: (request: VoiceFormRequest) => void,
  accept?: (request: VoiceFormRequest) => boolean,
) {
  const handler = useRef(onRequest);
  const acceptRef = useRef(accept);

  useEffect(() => {
    handler.current = onRequest;
    acceptRef.current = accept;
  });

  useEffect(() => {
    const take = () => {
      const request = useAssistantStore.getState().takeFormRequest(form, acceptRef.current);
      if (request) handler.current(request);
    };
    const timer = window.setTimeout(take, 0);
    const unsubscribe = useAssistantStore.subscribe((state, previous) => {
      if (state.formRequest && state.formRequest !== previous.formRequest) take();
    });

    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [form]);
}
