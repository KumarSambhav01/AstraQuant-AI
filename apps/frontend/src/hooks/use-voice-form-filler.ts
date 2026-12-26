"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { speechPlayer, type SpeakOutcome } from "@/lib/voice/speech-player";
import { parseSpokenNumber } from "@/lib/voice/spoken-number";
import { resolveCompany, say } from "@/lib/voice/voice-talk";
import { useAssistantStore, type VoiceFormPrefill, type VoiceFormRequest } from "@/store/assistant.store";
import { useVoiceStore, type VoiceLanguage } from "@/store/voice.store";
import type { VoiceFormKind } from "@/lib/voice/voice-commands";

const PLAYER_ID = "voice-form";
/** Tries per question before the user is asked to type the answer instead. */
const MAX_TRIES = 3;
const CANCEL = /^(?:stop|cancel|quit|exit|never mind|रुको|बंद करो|रद्द करो|कैंसल)$/i;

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
  /** Everything filled in, in one spoken sentence. */
  summary: (values: Record<string, string>, language: VoiceLanguage, names: Record<string, string>) => string;
  /** Prefill from the first sentence → form field values. */
  prefillValues: (prefill: VoiceFormPrefill) => Record<string, string>;
  /** Moves focus to the form's big Save button (the user must tap it). */
  focusSave: () => void;
}

// --------------------------------------------------------------- parsers

const BUY = /\b(?:buy|bought|purchase|purchased|bye)\b|खरीद/i;
const SELL = /\b(?:sell|sold|cell)\b|बेच/i;
const ABOVE = /\b(?:above|over|up|rises?|higher|more)\b|ऊपर|ज़?्यादा/i;
const BELOW = /\b(?:below|under|down|falls?|drops?|lower|less)\b|नीचे|कम|गिर/i;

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
  const [prompt, setPrompt] = useState("");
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

  const language = () => useVoiceStore.getState().language;

  const talk = useCallback(async (text: string): Promise<SpeakOutcome | "off"> => {
    setPrompt(text);
    setBlocked(false);

    const voice = useVoiceStore.getState();

    if (!voice.speakAnswers) return "off";

    setPhase("speaking");
    const outcome = await speechPlayer.speak(PLAYER_ID, text, voice.language, voice.rate);

    if (outcome === "no-voice") setNoVoice(true);
    if (outcome === "blocked") setBlocked(true);

    return outcome;
  }, []);

  /** Asks the current question and, once it has been said, listens for the answer. */
  const ask = useCallback(
    async (step: FillStep, prefix = "") => {
      stepRef.current = step;

      const question = say(language(), step.question.en, step.question.hi);
      const outcome = await talk(prefix ? `${prefix} ${question}` : question);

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
    const text = `${summary(getValues(), language(), namesRef.current)} ${say(
      language(),
      "Please check it, then tap the big Save button. I will not save it for you.",
      "कृपया जांच लें, फिर बड़ा Save बटन ख़ुद दबाएं। मैं इसे सेव नहीं करूंगा।",
    )}`;

    focusSave();
    await talk(text);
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
    async (step: FillStep, reason: string) => {
      triesRef.current += 1;

      if (triesRef.current >= MAX_TRIES) {
        await talk(
          `${reason} ${say(language(), "Please type it in the form instead.", "कृपया इसे फॉर्म में टाइप करें।")}`,
        );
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
        await retry(
          step,
          say(language(), `Sorry, I didn't understand “${text}”.`, `माफ़ कीजिए, “${text}” समझ नहीं आया।`),
        );
        return;
      }

      const { setValue, validateField } = optionsRef.current;

      setValue(step.field, parsed.value);
      if (parsed.spoken) namesRef.current = { ...namesRef.current, [step.field]: parsed.spoken };

      const error = await validateField(step.field);

      if (!activeRef.current) return;

      if (error) {
        await retry(step, error);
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
    setPrompt("");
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
      if (activeRef.current && messages.length) void talk(messages.join(" "));
    },
    [talk],
  );

  /** "Tap to listen" after the browser blocked speech. */
  const replay = useCallback(() => {
    speechPlayer.clearBlocked();
    const voice = useVoiceStore.getState();

    if (prompt) void speechPlayer.speak(PLAYER_ID, prompt, voice.language, voice.rate);
  }, [prompt]);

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
