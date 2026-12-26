"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { PAGE_SUMMARIES, inLanguage, pageContextFor, usePageTabStore } from "@/lib/voice/page-context";
import { bilingual, speechFor } from "@/lib/voice/hindi";
import { speechPlayer } from "@/lib/voice/speech-player";
import { useAssistantStore } from "@/store/assistant.store";
import { useAuthStore } from "@/store/auth.store";
import { useVoiceStore } from "@/store/voice.store";

const PLAYER_ID = "voice-help";
const LONG_PRESS_MS = 600;
const INTERACTIVE =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"], [role="menuitem"], [role="option"], [role="combobox"]';

/** Only speak over our own label/summary speech, never over an answer, a question or the user. */
function canSpeak(): boolean {
  const owner = speechPlayer.getSnapshot().ownerId;

  return (owner === null || owner === PLAYER_ID) && !useAssistantStore.getState().formFilling;
}

function speakHelp(text: string, language = useVoiceStore.getState().language) {
  if (!text || !canSpeak()) return;

  void speechPlayer.speak(PLAYER_ID, text, language, useVoiceStore.getState().rate);
}

/** The accessible name of a control: aria-label, aria-labelledby, its <label>, its text, placeholder, title. */
export function labelOf(element: Element): string {
  const el = element as HTMLElement;
  const aria = el.getAttribute("aria-label");
  if (aria) return aria;

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    // The field's name only: a typed value (and never a password) is not read.
    const label = el.labels?.[0]?.textContent?.trim();
    if (label) return label;
    if ("placeholder" in el && el.placeholder) return el.placeholder;
  }

  const text = el.textContent?.replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 120);

  return el.getAttribute("title") ?? "";
}

/**
 * Voice help mode (profile setting): a short fixed summary when a page opens,
 * the label of a focused or long-pressed control, and larger text and
 * buttons (`data-voice-help` on <html>, see globals.css). No AI calls.
 */
export function VoiceHelpReader() {
  const on = useAuthStore((s) => s.user?.voiceHelp ?? false);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const tab = usePageTabStore((s) => s.tab);

  useEffect(() => {
    const root = document.documentElement;

    if (on) root.dataset.voiceHelp = "on";
    else delete root.dataset.voiceHelp;

    return () => {
      delete root.dataset.voiceHelp;
    };
  }, [on]);

  // Page summary, after the shell has stopped the previous page's audio.
  useEffect(() => {
    if (!on) return;

    const context = pageContextFor(pathname, search, tab);
    if (!context) return;

    const timer = window.setTimeout(() => {
      speakHelp(inLanguage(PAGE_SUMMARIES[context.page], useVoiceStore.getState().language));
    }, 400);

    return () => window.clearTimeout(timer);
  }, [on, pathname, search, tab]);

  // Labels on focus and on long press (the click after a long press is swallowed).
  useEffect(() => {
    if (!on) return;

    let pressTimer = 0;
    let pressStart: { x: number; y: number } | null = null;
    let swallowClick = false;
    let focusTimer = 0;
    // Labels are English UI text: in Hindi they come from the translation file (English voice if missing).
    const readLabel = (target: Element) => {
      const spoken = speechFor(bilingual(labelOf(target)), useVoiceStore.getState().language);

      speakHelp(spoken.text, spoken.language);
    };

    const onFocus = (event: FocusEvent) => {
      const target = (event.target as Element | null)?.closest?.(INTERACTIVE);
      if (!target) return;

      window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(() => readLabel(target), 200);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest?.(`${INTERACTIVE}, h1, h2, h3, p, li, td, label`);
      if (!target) return;

      window.clearTimeout(pressTimer);
      pressStart = { x: event.clientX, y: event.clientY };
      pressTimer = window.setTimeout(() => {
        swallowClick = Boolean(target.closest(INTERACTIVE));
        readLabel(target);
      }, LONG_PRESS_MS);
    };

    const cancelPress = () => window.clearTimeout(pressTimer);
    // A finger always moves a little: only a real drag cancels the long press.
    const onPointerMove = (event: PointerEvent) => {
      if (pressStart && Math.hypot(event.clientX - pressStart.x, event.clientY - pressStart.y) > 10) cancelPress();
    };

    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;

      // A long press only reads the label; it never presses the button.
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    const onContextMenu = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(INTERACTIVE)) event.preventDefault();
    };

    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", cancelPress);
    document.addEventListener("pointercancel", cancelPress);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onContextMenu);

    return () => {
      window.clearTimeout(pressTimer);
      window.clearTimeout(focusTimer);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", cancelPress);
      document.removeEventListener("pointercancel", cancelPress);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onContextMenu);
    };
  }, [on]);

  return null;
}
