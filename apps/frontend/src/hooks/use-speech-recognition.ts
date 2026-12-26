"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  createSpeechRecognition,
  isRecognitionSupported,
  isSynthesisSupported,
  registerVoiceStopper,
  voiceErrorKind,
  type SpeechRecognitionLike,
  type VoiceErrorKind,
} from "@/lib/voice/speech-api";
import { speechPlayer } from "@/lib/voice/speech-player";
import { recognitionLanguage, useVoiceStore } from "@/store/voice.store";

const noop = () => () => {};

/** Feature checks that are false on the server and during hydration (no mismatch). */
export function useVoiceSupport() {
  const recognition = useSyncExternalStore(noop, isRecognitionSupported, () => false);
  const synthesis = useSyncExternalStore(noop, isSynthesisSupported, () => false);

  return { recognition, synthesis };
}

interface Options {
  /** Keep listening across pauses until the user taps stop (dictation). */
  continuous?: boolean;
  /** Called on every recognition update (live transcript). */
  onResult?: (finalText: string, interim: string) => void;
  /** Called once listening ends, with everything recognised ("" if nothing). */
  onEnd?: (finalText: string) => void;
}

/**
 * Browser speech recognition. The microphone is requested only when `start`
 * runs (always from a click). Speech audio is handled by the browser itself.
 */
export function useSpeechRecognition({ continuous = false, onResult, onEnd }: Options = {}) {
  const { recognition: supported } = useVoiceSupport();
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<VoiceErrorKind | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef("");
  const onEndRef = useRef(onEnd);
  const onResultRef = useRef(onResult);

  useEffect(() => {
    onEndRef.current = onEnd;
    onResultRef.current = onResult;
  }, [onEnd, onResult]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const abort = useCallback(() => {
    const current = recognitionRef.current;

    if (current) {
      current.onend = null;
      current.onresult = null;
      current.onerror = null;
      current.abort();
    }

    recognitionRef.current = null;
    setListening(false);
    setInterim("");
  }, []);

  const start = useCallback(() => {
    const recognition = createSpeechRecognition();

    if (!recognition) {
      setError("unsupported");
      return;
    }

    abort();
    // Don't talk over the user, and don't let the mic hear our own speech.
    speechPlayer.stop();

    // Auto listens in hi-IN (it also writes English, in Devanagari); the server picks the reply language.
    recognition.lang = recognitionLanguage(useVoiceStore.getState().mode);
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    finalRef.current = "";
    setFinalText("");
    setInterim("");
    setError(null);

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let pending = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";

        if (result.isFinal) {
          finalRef.current = `${finalRef.current} ${text}`.replace(/\s+/g, " ").trim();
        } else {
          pending += text;
        }
      }

      setFinalText(finalRef.current);
      setInterim(pending.trim());
      onResultRef.current?.(finalRef.current, pending.trim());
    };
    recognition.onerror = (event) => {
      const kind = voiceErrorKind(event.error);
      if (kind) setError(kind);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      setInterim("");
      onEndRef.current?.(finalRef.current);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setError("failed");
    }
  }, [abort, continuous]);

  const toggle = useCallback(() => {
    if (recognitionRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  // A page change (AppShell) or unmount ends listening.
  useEffect(() => registerVoiceStopper(abort), [abort]);
  useEffect(() => abort, [abort]);

  return {
    supported,
    listening,
    /** Recognised so far (final parts). */
    finalText,
    /** The words still being recognised. */
    interim,
    error,
    clearError: useCallback(() => setError(null), []),
    start,
    stop,
    toggle,
  };
}
