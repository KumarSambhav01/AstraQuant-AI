/** Asks the shell to play the short "saved" tick (see SaveCelebration). */
export const SAVED_EVENT = "astraquant:saved";

export function celebrateSave(message = "Saved"): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(new CustomEvent<string>(SAVED_EVENT, { detail: message }));
}
