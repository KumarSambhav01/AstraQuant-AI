import type { VoiceLanguage } from "@/store/voice.store";

import { isSynthesisSupported } from "./speech-api";
import { splitForSpeech, toSpeakableText } from "./speech-text";

export type PlayerStatus = "idle" | "playing" | "paused";

export interface PlayerSnapshot {
  /** Which text is loaded (a Listen button compares it with its own id). */
  ownerId: string | null;
  status: PlayerStatus;
  rate: number;
  /** The browser refused to speak before the user tapped something (autoplay rule). */
  blocked: boolean;
}

const IDLE: PlayerSnapshot = { ownerId: null, status: "idle", rate: 1, blocked: false };

/** How a `speak` call ended. */
export type SpeakOutcome = "ended" | "stopped" | "blocked" | "no-voice" | "unsupported";

/**
 * Whether an installed voice speaks this language. `null` while the browser
 * has not listed its voices yet (some load them late).
 */
export function hasVoiceFor(language: VoiceLanguage): boolean | null {
  if (!isSynthesisSupported()) return false;

  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const base = language.slice(0, 2);

  return voices.some((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base));
}

/** Waits (at most `ms`) for the browser to list its voices. */
export function voicesReady(ms = 1500): Promise<void> {
  if (!isSynthesisSupported() || window.speechSynthesis.getVoices().length > 0) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      window.speechSynthesis.removeEventListener("voiceschanged", done);
      resolve();
    };
    const timer = window.setTimeout(done, ms);

    window.speechSynthesis.addEventListener("voiceschanged", done);
  });
}

/** Picks an installed voice for the language (exact match, then same base language). */
function pickVoice(language: VoiceLanguage): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const base = language.slice(0, 2);

  return (
    voices.find((v) => v.lang.replace("_", "-") === language) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
    null
  );
}

/**
 * One speaker for the whole app: starting a new text stops the previous one.
 * Text is cleaned (no markdown or links, amounts read naturally) and spoken in
 * sentence-sized pieces so long answers aren't cut off.
 */
class SpeechPlayer {
  private snapshot: PlayerSnapshot = IDLE;
  private listeners = new Set<() => void>();
  private chunks: string[] = [];
  private index = 0;
  private language: VoiceLanguage = "en-IN";
  /** Bumped on every play/stop so callbacks of an old utterance are ignored. */
  private session = 0;
  /** The last text was read to the end (not stopped). */
  private finishedNaturally = false;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  getServerSnapshot = () => IDLE;

  play(ownerId: string, markdown: string, language: VoiceLanguage, rate: number): boolean {
    if (!isSynthesisSupported()) return false;

    this.stop();

    this.chunks = splitForSpeech(toSpeakableText(markdown, language));
    if (this.chunks.length === 0) return false;

    this.index = 0;
    this.language = language;
    this.set({ ownerId, status: "playing", rate, blocked: false });
    this.speakCurrent();

    return true;
  }

  /**
   * Speaks and resolves when the text has been read (or was stopped, or could
   * not play). Hindi without an installed Hindi voice is not read with another
   * language's voice: the caller shows the text instead.
   */
  async speak(ownerId: string, text: string, language: VoiceLanguage, rate: number): Promise<SpeakOutcome> {
    if (!isSynthesisSupported()) return "unsupported";

    await voicesReady();

    if (language === "hi-IN" && hasVoiceFor(language) === false) return "no-voice";

    this.finishedNaturally = false;

    if (!this.play(ownerId, text, language, rate)) return "stopped";

    // Subscribed after play(): its own stop() of an earlier text must not end this promise.
    return new Promise<SpeakOutcome>((resolve) => {
      const unsubscribe = this.subscribe(() => {
        const snap = this.snapshot;

        if (snap.ownerId === ownerId && snap.status !== "idle") return;

        unsubscribe();
        resolve(snap.blocked ? "blocked" : this.finishedNaturally ? "ended" : "stopped");
      });
    });
  }

  /** Clears the "blocked" note once the user has tapped to listen. */
  clearBlocked() {
    if (this.snapshot.blocked) this.set({ ...this.snapshot, blocked: false });
  }

  pause() {
    if (this.snapshot.status !== "playing") return;

    window.speechSynthesis.pause();
    this.set({ ...this.snapshot, status: "paused" });
  }

  resume() {
    if (this.snapshot.status !== "paused") return;

    window.speechSynthesis.resume();
    this.set({ ...this.snapshot, status: "playing" });
  }

  /** New speed applies from the current piece, which starts again. */
  setRate(rate: number) {
    if (this.snapshot.status === "idle") {
      this.set({ ...this.snapshot, rate });
      return;
    }

    this.set({ ...this.snapshot, rate, status: "playing" });
    this.session++;
    window.speechSynthesis.cancel();
    this.speakCurrent();
  }

  stop() {
    this.session++;

    if (isSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }

    this.chunks = [];
    this.index = 0;

    if (this.snapshot.status !== "idle") {
      this.set({ ...this.snapshot, ownerId: null, status: "idle" });
    }
  }

  private speakCurrent() {
    const text = this.chunks[this.index];
    if (text === undefined) return;

    const session = this.session;
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(this.language);

    utterance.lang = this.language;
    if (voice) utterance.voice = voice;
    utterance.rate = this.snapshot.rate;

    utterance.onend = () => {
      if (session !== this.session) return;

      this.index++;

      if (this.index < this.chunks.length) {
        this.speakCurrent();
      } else {
        this.finishedNaturally = true;
        this.stop();
      }
    };
    utterance.onerror = (event) => {
      // "interrupted"/"canceled" come from our own stop or speed change.
      if (session !== this.session || event.error === "interrupted" || event.error === "canceled") {
        return;
      }

      if (event.error === "not-allowed") {
        // Autoplay rule: speech needs a tap first. Callers offer "Tap to listen".
        this.session++;
        window.speechSynthesis.cancel();
        this.chunks = [];
        this.set({ ...this.snapshot, ownerId: null, status: "idle", blocked: true });
        return;
      }

      this.stop();
    };

    window.speechSynthesis.speak(utterance);
  }

  private set(next: PlayerSnapshot) {
    this.snapshot = next;
    this.listeners.forEach((listener) => listener());
  }
}

export const speechPlayer = new SpeechPlayer();
