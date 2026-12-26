"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { createSpeechRecognition, isRecognitionSupported, type SpeechRecognitionLike } from "@/lib/voice/speech-api";
import { findWakeName } from "@/lib/voice/wake-word";
import { recognitionLanguage, useVoiceStore } from "@/store/voice.store";

/** No use for 10 minutes pauses hands-free listening (resume with one tap). */
export const WAKE_IDLE_MS = 10 * 60 * 1000;
const RESTART_MIN_MS = 1_000;
const RESTART_MAX_MS = 60_000;
/** A session shorter than this counts as a failed start (backs off instead of looping). */
const SHORT_SESSION_MS = 4_000;

export type WakeState = "off" | "listening" | "paused" | "idle" | "blocked";

function subscribeVisibility(callback: () => void) {
  document.addEventListener("visibilitychange", callback);

  return () => document.removeEventListener("visibilitychange", callback);
}

interface Options {
  /** The setting is on. */
  enabled: boolean;
  /** Something else uses the microphone or speaker now (assistant listening, thinking or speaking). */
  busy: boolean;
  name: string;
  /** The name was heard; `rest` = words said after it in the same breath (may be empty). */
  onWake: (rest: string) => void;
}

/**
 * Hands-free: listens only for the assistant's name. Every other word is
 * dropped at once (never kept, shown or sent anywhere by the app). Pauses
 * while anything speaks or listens, while the tab is hidden and after 10
 * idle minutes; restarts with a growing delay so a failing microphone never
 * loops; "not allowed" turns the setting off.
 */
export function useWakeWord({ enabled, busy, name, onWake }: Options) {
  const supported = useSyncExternalStore(
    () => () => {},
    isRecognitionSupported,
    () => false,
  );
  const visible = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
  const [idle, setIdle] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [hearing, setHearing] = useState(false);
  const onWakeRef = useRef(onWake);
  const lastActivity = useRef(0);

  useEffect(() => {
    onWakeRef.current = onWake;
  }, [onWake]);

  const active = supported && enabled && !busy && visible && !idle && !blocked;

  // Idle timer: any tap or key press counts as use.
  useEffect(() => {
    if (!enabled) return;

    lastActivity.current = Date.now();
    const touch = () => {
      lastActivity.current = Date.now();
    };
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current >= WAKE_IDLE_MS) setIdle(true);
    }, 30_000);

    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("keydown", touch);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, [enabled]);

  useEffect(() => {
    if (!active) return;

    let recognition: SpeechRecognitionLike | null = null;
    let restartTimer = 0;
    let delay = RESTART_MIN_MS;
    let startedAt = 0;
    let stopped = false;

    const start = () => {
      if (stopped) return;

      recognition = createSpeechRecognition();
      if (!recognition) return;

      recognition.lang = recognitionLanguage(useVoiceStore.getState().mode);
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.maxAlternatives = 3;
      recognition.onstart = () => {
        startedAt = Date.now();
        setHearing(true);
      };
      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (!result.isFinal) continue;

          for (let a = 0; a < result.length; a++) {
            // Checked and dropped: nothing heard is kept.
            const match = findWakeName(result[a].transcript, name);

            if (match) {
              stopped = true;
              recognition?.abort();
              lastActivity.current = Date.now();
              onWakeRef.current(match.rest);
              return;
            }
          }
        }
      };
      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          stopped = true;
          setBlocked(true);
          useVoiceStore.getState().setWakeWord(false);
        }
      };
      recognition.onend = () => {
        setHearing(false);
        if (stopped) return;

        // Browsers end long sessions on their own: restart, backing off if it keeps ending quickly.
        delay = Date.now() - startedAt < SHORT_SESSION_MS ? Math.min(delay * 2, RESTART_MAX_MS) : RESTART_MIN_MS;
        restartTimer = window.setTimeout(start, delay);
      };

      try {
        recognition.start();
      } catch {
        restartTimer = window.setTimeout(start, (delay = Math.min(delay * 2, RESTART_MAX_MS)));
      }
    };

    start();

    return () => {
      stopped = true;
      window.clearTimeout(restartTimer);

      if (recognition) {
        recognition.onend = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.abort();
      }

      setHearing(false);
    };
  }, [active, name]);

  const resume = useCallback(() => {
    lastActivity.current = Date.now();
    setBlocked(false);
    setIdle(false);
  }, []);

  const state: WakeState = !supported || !enabled
    ? blocked
      ? "blocked"
      : "off"
    : idle
      ? "idle"
      : active && hearing
        ? "listening"
        : "paused";

  return { supported, state, resume };
}
