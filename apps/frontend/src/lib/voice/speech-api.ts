/**
 * The browser's built-in Web Speech API (no paid service, no package).
 * TypeScript's DOM lib has speechSynthesis but not SpeechRecognition,
 * so the part we use is declared here.
 */

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function recognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;

  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  const Recognition = recognitionConstructor();

  return Recognition ? new Recognition() : null;
}

export const isRecognitionSupported = (): boolean => recognitionConstructor() !== null;

export const isSynthesisSupported = (): boolean =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  typeof window.SpeechSynthesisUtterance === "function";

export type VoiceErrorKind =
  | "permission"
  | "no-speech"
  | "no-microphone"
  | "network"
  | "unsupported"
  | "language"
  | "failed";

export const VOICE_ERROR_MESSAGES: Record<VoiceErrorKind, string> = {
  permission:
    "Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again.",
  "no-speech": "I didn't hear anything. Tap the mic and speak again.",
  "no-microphone": "No microphone was found. Connect one and try again.",
  network: "Your browser's speech service could not be reached. Check your connection or type instead.",
  unsupported: "Voice input isn't supported in this browser. You can still type.",
  language: "Your browser can't recognise this language. Pick another one in Settings → Voice.",
  failed: "Voice input stopped unexpectedly. Please try again.",
};

/** Maps a SpeechRecognition error code to what we tell the user. `null` = not an error (aborted by us). */
export function voiceErrorKind(code: string): VoiceErrorKind | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "permission";
    case "no-speech":
      return "no-speech";
    case "audio-capture":
      return "no-microphone";
    case "network":
      return "network";
    case "language-not-supported":
      return "language";
    case "aborted":
      return null;
    default:
      return "failed";
  }
}

// ------------------------------------------------------------ global stop

const stoppers = new Set<() => void>();

/** Listening sessions register here so a page change can end them. */
export function registerVoiceStopper(stop: () => void): () => void {
  stoppers.add(stop);

  return () => {
    stoppers.delete(stop);
  };
}

/** Ends every active listening session (speech output is stopped separately). */
export function stopAllListening(): void {
  stoppers.forEach((stop) => stop());
}
