"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquareText, Mic, RotateCcw, Square, Volume2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AssistantOrb, type OrbState } from "@/components/voice/assistant-orb";
import { MicToggle, VOICE_PRIVACY_NOTE, useVoiceNotice } from "@/components/voice/mic-toggle";
import { ROUTES } from "@/constants/routes";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { useWakeWord } from "@/hooks/use-wake-word";
import { playChime } from "@/lib/voice/chime";
import { replyLanguageFor, textLanguage } from "@/lib/voice/language";
import { getApiErrorMessages } from "@/lib/api";
import { usePageTabStore, pageContextFor, type PageContext } from "@/lib/voice/page-context";
import { VOICE_ERROR_MESSAGES } from "@/lib/voice/speech-api";
import { speechPlayer, type SpeakOutcome } from "@/lib/voice/speech-player";
import {
  VOICE_COMMAND_EXAMPLES,
  parseVoiceCommand,
  stripAssistantName,
  type VoiceFormKind,
  type VoiceFormSlots,
} from "@/lib/voice/voice-commands";
import { resolveCompany, say, useAssistantName } from "@/lib/voice/voice-talk";
import { cn } from "@/lib/utils";
import { aiService } from "@/services/ai.service";
import { useAssistantStore, type VoiceFormPrefill } from "@/store/assistant.store";
import { useAuthStore } from "@/store/auth.store";
import { VOICE_MODES, useVoiceStore, type VoiceLanguage } from "@/store/voice.store";

type Phase = "idle" | "listening" | "thinking" | "speaking" | "done";

interface Reply {
  /** What the user said (after the assistant's name was removed). */
  question: string | null;
  text: string;
  /** Read aloud with "Replay"; false for short status lines. */
  speakable: boolean;
  /** An error message (shown in the error colour). */
  error?: boolean;
  /** Language it is written in (Replay reads it with that voice). */
  language?: VoiceLanguage;
}

/** The player id of the assistant's own speech (Listen buttons elsewhere use other ids). */
const PLAYER_ID = "voice-assistant";

const FORM_PAGES: Record<VoiceFormKind, string> = {
  transaction: ROUTES.portfolio,
  alert: ROUTES.alerts,
  watchlist: ROUTES.watchlist,
};

const PHASE_STATUS: Record<Phase, string> = {
  idle: "",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  done: "Answer ready",
};

function currentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

/**
 * The named voice assistant (floating mic on every page but Copilot).
 * Page commands run at once; "explain this page" explains the current page,
 * tab or stock; anything else goes to the Copilot with the page as context.
 * Answers are read aloud (setting on by default). Voice never saves, changes
 * or deletes: forms are only filled in and wait for the user's tap.
 */
export function VoiceAssistant() {
  const router = useRouter();
  const pathname = usePathname();
  const name = useAssistantName();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [rawPhase, setPhase] = useState<Phase>("idle");
  const [reply, setReply] = useState<Reply | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  /** The next sentence answers our "What should I search for?". */
  const awaitingSearch = useRef(false);
  const request = useRef<AbortController | null>(null);
  /** Speech to say once the next page has opened (the shell stops audio on every page change). */
  const pendingSpeech = useRef<string | null>(null);
  /** Starts listening again after a question we asked ("What should I search for?"). */
  const listenAgain = useRef<() => void>(() => undefined);
  const { showNotice, acknowledge } = useVoiceNotice();
  const formFilling = useAssistantStore((s) => s.formFilling);
  const player = useSyncExternalStore(speechPlayer.subscribe, speechPlayer.getSnapshot, speechPlayer.getServerSnapshot);
  const speaking = player.ownerId === PLAYER_ID && player.status !== "idle";

  /** Language of the request being handled: replies to it are spoken in it. */
  const currentLanguage = useRef<VoiceLanguage | null>(null);
  const language = (): VoiceLanguage => currentLanguage.current ?? useVoiceStore.getState().language;

  const context = (): PageContext | null =>
    pageContextFor(pathname, currentSearch(), usePageTabStore.getState().tab);

  /** Speaks (if the setting is on) and reports blocked autoplay / missing Hindi voice. */
  const speak = useCallback(async (text: string, force = false, lang?: VoiceLanguage): Promise<SpeakOutcome | "off"> => {
    const voice = useVoiceStore.getState();

    if (!force && !voice.speakAnswers) return "off";

    setBlocked(false);
    setNoVoice(false);
    setPhase("speaking");

    // The reply's own language, else whatever script the text is in.
    const spokenIn = lang ?? textLanguage(text, voice.language);
    const outcome = await speechPlayer.speak(PLAYER_ID, text, spokenIn, voice.rate);

    if (outcome === "blocked") setBlocked(true);
    if (outcome === "no-voice") setNoVoice(true);
    setPhase((current) => (current === "speaking" ? "done" : current));

    return outcome;
  }, []);

  const show = useCallback(
    async (next: Reply, options: { thenListen?: boolean } = {}) => {
      const withLanguage = { ...next, language: next.language ?? currentLanguage.current ?? undefined };

      setReply(withLanguage);
      setPhase("done");

      const outcome = await speak(withLanguage.text, false, withLanguage.language);

      if (options.thenListen && (outcome === "ended" || outcome === "off" || outcome === "no-voice")) {
        listenAgain.current();
      }
    },
    [speak],
  );

  const cancelRequest = () => {
    request.current?.abort();
    request.current = null;
  };

  const newRequest = () => {
    cancelRequest();
    request.current = new AbortController();

    return request.current.signal;
  };

  // ------------------------------------------------------------ actions

  const openForm = async (form: VoiceFormKind, slots: VoiceFormSlots, question: string) => {
    const lang = language();
    const prefill: VoiceFormPrefill = {
      type: slots.type,
      quantity: slots.quantity,
      price: slots.price,
      direction: slots.direction,
    };
    const ctx = context();

    if (slots.company) {
      setPhase("thinking");
      const signal = newRequest();

      try {
        const match = await resolveCompany(slots.company, signal);

        if (match) {
          prefill.symbol = match.symbol;
          prefill.companyName = match.name;
        }
      } catch {
        if (signal.aborted) return;
        // Search down: the form asks for the company itself.
      }
    }

    // A price alert for the stock on screen opens that stock's own alert dialog.
    const onStockPage = ctx?.page === "stock" && form === "alert" && (!prefill.symbol || prefill.symbol === ctx.symbol);
    if (onStockPage && ctx?.symbol) prefill.symbol = ctx.symbol;

    useAssistantStore.getState().requestForm(form, prefill);
    setReply({
      question,
      text: say(lang, "Opening the form. I'll ask for each detail. You tap Save at the end.", "फॉर्म खोल रहा हूं। मैं हर जानकारी पूछूंगा। आख़िर में Save आप ख़ुद दबाएं।"),
      speakable: false,
    });
    setPhase("done");
    setOpen(false);

    const target = FORM_PAGES[form];
    const here = `${pathname}${currentSearch()}`;

    if (!onStockPage && here !== target) router.push(target);
  };

  const runSearch = async (query: string, question: string) => {
    const lang = language();

    setPhase("thinking");
    const signal = newRequest();

    try {
      const match = await resolveCompany(query, signal);

      if (!match) {
        await show(
          {
            question,
            text: say(lang, `I couldn't find a stock for ${query}. Try the company name or ticker.`, `${query} के लिए कोई शेयर नहीं मिला। कंपनी का नाम या टिकर बोलें।`),
            speakable: true,
          },
        );
        return;
      }

      const text = say(lang, `Opening ${match.name}, ${match.symbol}.`, `${match.name}, ${match.symbol} खोल रहा हूं।`);

      setReply({ question, text, speakable: true });
      setPhase("done");
      pendingSpeech.current = text;
      router.push(ROUTES.stock(match.symbol));
    } catch (error) {
      if (signal.aborted) return;
      await show({ question, text: getApiErrorMessages(error)[0] ?? "Search is unavailable right now.", speakable: true, error: true });
    }
  };

  const explain = async (question: string) => {
    const ctx = context();
    const lang = language();

    if (!ctx) {
      await ask(question);
      return;
    }

    setPhase("thinking");
    const signal = newRequest();

    try {
      // Auto: the server answers in the language of the question (sent only to pick it).
      const result = await aiService.explainPageSpoken(
        { page: ctx.page, symbol: ctx.symbol, language: useVoiceStore.getState().mode, question: question.slice(0, 500) },
        signal,
      );

      useVoiceStore.getState().noteReplyLanguage(result.language);
      useAssistantStore.getState().pushExchange(question, result.text);
      await show({ question, text: result.text, speakable: true, language: result.language ?? lang });
    } catch (error) {
      if (signal.aborted) return;
      await show({ question, text: getApiErrorMessages(error).join(" "), speakable: true, error: true });
    }
  };

  const ask = async (question: string) => {
    const ctx = context();
    const lang = language();

    setPhase("thinking");
    const signal = newRequest();

    try {
      const result = await aiService.askVoice(
        {
          message: question.slice(0, 500),
          ...(ctx ? { page: ctx.page, ...(ctx.symbol ? { symbol: ctx.symbol } : {}) } : {}),
          language: useVoiceStore.getState().mode,
          history: useAssistantStore.getState().history,
        },
        signal,
      );

      // The server says which language it answered in; the matching voice reads it.
      useVoiceStore.getState().noteReplyLanguage(result.language);
      useAssistantStore.getState().pushExchange(question, result.text);
      await show({ question, text: result.text, speakable: true, language: result.language ?? lang });
    } catch (error) {
      if (signal.aborted) return;
      await show({ question, text: getApiErrorMessages(error).join(" "), speakable: true, error: true });
    }
  };

  const setVoiceHelp = async (on: boolean, question: string) => {
    const lang = language();

    try {
      await useAuthStore.getState().updateProfile({ voiceHelp: on });
      await show({
        question,
        text: on
          ? say(lang, "Voice help is on. I'll read each page and the buttons you touch.", "वॉइस हेल्प चालू है। मैं हर पेज और आपके छुए बटन पढ़ूंगा।")
          : say(lang, "Voice help is off.", "वॉइस हेल्प बंद है।"),
        speakable: true,
      });
    } catch (error) {
      await show({ question, text: getApiErrorMessages(error).join(" "), speakable: true, error: true });
    }
  };

  const handle = async (spoken: string) => {
    const question = stripAssistantName(spoken, name);
    const voiceState = useVoiceStore.getState();

    // English or Hindi (or a mix): short replies follow the question; "answer in English" wins once.
    currentLanguage.current = replyLanguageFor(question || spoken, voiceState.mode, voiceState.language);
    const lang = language();

    if (!question) {
      await show({ question: null, text: say(lang, `Yes? I'm ${name}. How can I help?`, `जी? मैं ${name} हूं। बताइए, क्या मदद करूं?`), speakable: true });
      return;
    }

    if (awaitingSearch.current) {
      awaitingSearch.current = false;
      await runSearch(question, question);
      return;
    }

    const command = parseVoiceCommand(question);

    switch (command.kind) {
      case "stop":
        stopAll();
        setOpen(false);
        return;
      case "navigate":
        setReply({ question, text: say(lang, `Opening ${command.label}.`, `${command.label} खोल रहा हूं।`), speakable: false });
        setPhase("done");
        // Voice help reads the new page itself; otherwise a short confirmation after the page change.
        pendingSpeech.current = useAuthStore.getState().user?.voiceHelp ? null : say(lang, `Opening ${command.label}.`, `${command.label} खोल रहा हूं।`);
        router.push(command.href);
        return;
      case "search":
        if (command.query) {
          await runSearch(command.query, question);
        } else {
          awaitingSearch.current = true;
          await show({ question, text: say(lang, "What should I search for?", "क्या खोजूं?"), speakable: true }, { thenListen: true });
        }
        return;
      case "explain":
        await explain(question);
        return;
      case "voice-help":
        await setVoiceHelp(command.on, question);
        return;
      case "form":
        await openForm(command.form, command.slots, question);
        return;
      case "question":
        await ask(command.text);
    }
  };

  // ---------------------------------------------------------- listening

  const voice = useSpeechRecognition({
    onEnd: (finalText) => {
      if (finalText) {
        void handle(finalText);
      } else {
        awaitingSearch.current = false;
        setPhase((current) => (current === "thinking" || current === "speaking" ? current : reply ? "done" : "idle"));
      }
    },
  });
  useEffect(() => {
    listenAgain.current = voice.start;
  }, [voice.start]);


  useEffect(() => {
    const text = pendingSpeech.current;
    if (!text) return;

    pendingSpeech.current = null;
    const timer = window.setTimeout(() => void speak(text), 150);

    return () => window.clearTimeout(timer);
  }, [pathname, speak]);

  const stopAll = () => {
    cancelRequest();
    awaitingSearch.current = false;
    if (voice.listening) voice.stop();
    if (speechPlayer.getSnapshot().ownerId === PLAYER_ID) speechPlayer.stop();
    setPhase(reply ? "done" : "idle");
  };

  const listen = () => {
    acknowledge();
    cancelRequest();
    setOpen(true);
    setBlocked(false);
    // Never listen while speaking: start() stops any speech first.
    voice.start();
  };

  /** The floating mic: tap to talk; tap while listening to finish; tap while speaking to interrupt and listen. */
  const onMic = () => {
    if (voice.listening) {
      voice.stop();
      return;
    }

    listen();
  };

  const close = () => {
    stopAll();
    setOpen(false);
    voice.clearError();
  };

  const replay = () => {
    if (reply) void speak(reply.text, true, reply.language);
  };

  const openInCopilot = () => {
    const question = reply?.question;

    // Prefilled only: the user reads, edits and sends it in the Copilot.
    useVoiceStore.getState().setCopilotDraft(question ?? null);
    close();
    router.push(ROUTES.copilot);
  };

  // A page change ends listening (shell); an open request keeps going.
  useEffect(() => () => request.current?.abort(), []);

  // Listening comes straight from the recogniser; the rest is our own state.
  const phase: Phase = voice.listening ? "listening" : rawPhase;

  // ------------------------------------------------------------ hands-free

  const wakeWord = useVoiceStore((s) => s.wakeWord);
  const mode = useVoiceStore((s) => s.mode);
  const handleRef = useRef(handle);
  const listenRef = useRef(listen);

  useEffect(() => {
    handleRef.current = handle;
    listenRef.current = listen;
  });

  const onWake = useCallback((rest: string) => {
    playChime();
    // Give the name listener a moment to release the microphone.
    window.setTimeout(() => {
      if (rest) {
        setOpen(true);
        void handleRef.current(rest);
      } else {
        listenRef.current();
      }
    }, 350);
  }, []);

  const wake = useWakeWord({
    enabled: wakeWord,
    // Paused while anything listens or speaks (never hears our own voice), and while a form is filled by voice.
    busy: voice.listening || phase === "thinking" || player.status !== "idle" || formFilling,
    name,
    onWake,
  });

  if (!voice.supported || formFilling) return null;

  const orbState: OrbState =
    phase === "listening"
      ? "listening"
      : phase === "thinking"
        ? "thinking"
        : speaking
          ? "speaking"
          : wake.state === "listening"
            ? "waiting"
            : "idle";
  const live = voice.listening ? [voice.finalText, voice.interim].filter(Boolean).join(" ") : "";
  const busy = phase === "thinking";
  const showPanel = open;

  return (
    <>
      {showPanel && (
        <section
          id={panelId}
          aria-label={`${name}, voice assistant`}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
          }}
          className={cn(
            "animate-enter fixed z-30 bg-popover text-sm text-popover-foreground elevation-lift ring-1 ring-border",
            // Phones: a bottom sheet sitting on top of the bottom bar (never covering it).
            "inset-x-0 bottom-(--app-bottom) max-h-[60dvh] overflow-y-auto rounded-t-2xl p-4",
            "md:inset-x-auto md:right-6 md:bottom-[calc(var(--app-bottom)+5rem)] md:w-[22rem] md:rounded-2xl",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2.5 font-semibold">
              <AssistantOrb state={orbState} className="size-8" />
              {name}
            </p>
            {/* Quick language switch (same setting as Settings → Voice). */}
            <div role="radiogroup" aria-label="Reply language" className="ml-auto flex rounded-lg bg-muted p-0.5 text-xs">
              {VOICE_MODES.map(({ value, label, hint }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={mode === value}
                  title={hint}
                  lang={value === "hi-IN" ? "hi" : undefined}
                  onClick={() => useVoiceStore.getState().setMode(value)}
                  className={cn(
                    "min-h-8 rounded-md px-2 font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {value === "hi-IN" ? "हिन्दी" : label}
                </button>
              ))}
            </div>
            <Button type="button" variant="ghost" size="icon-sm" onClick={close} aria-label={`Close ${name}`}>
              <X />
            </Button>
          </div>

          {/* Short status only: a screen reader is not made to read the whole answer over our own voice. */}
          <p className="sr-only" role="status" aria-live="polite">
            {voice.error ? VOICE_ERROR_MESSAGES[voice.error] : PHASE_STATUS[phase]}
          </p>

          <div className="mt-3 space-y-3">
            {voice.error ? (
              <p className="text-destructive">{VOICE_ERROR_MESSAGES[voice.error]}</p>
            ) : phase === "listening" ? (
              <div>
                <p className="font-medium">Listening…</p>
                <p className={cn("mt-1 min-h-5 break-words", !live && "text-muted-foreground")}>
                  {live ||
                    `Hi, I'm ${name}. Try “${VOICE_COMMAND_EXAMPLES[0]}”, “${VOICE_COMMAND_EXAMPLES[1]}” or ask a question.`}
                </p>
              </div>
            ) : phase === "thinking" ? (
              <p className="text-muted-foreground">Thinking…</p>
            ) : reply ? (
              <div className="space-y-2">
                {reply.question && <p className="text-muted-foreground">“{reply.question}”</p>}
                <p
                  lang={reply.language === "hi-IN" ? "hi" : undefined}
                  className={cn("text-base leading-relaxed", reply.error && "text-destructive")}
                >
                  {reply.text}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground">Hi, I&apos;m {name}. Tap the mic and speak.</p>
            )}

            {phase === "speaking" && (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Volume2 className="size-4" aria-hidden />
                Speaking…
              </p>
            )}

            {blocked && reply && (
              <Button type="button" size="lg" className="w-full" onClick={() => { speechPlayer.clearBlocked(); replay(); }}>
                <Volume2 aria-hidden />
                Tap to listen
              </Button>
            )}

            {noVoice && (
              <p className="text-xs text-muted-foreground">
                This device has no Hindi voice installed, so the answer is shown as text. You can add one in your
                device&apos;s language settings.
              </p>
            )}

            {showNotice && <p className="text-xs text-muted-foreground">{VOICE_PRIVACY_NOTE}</p>}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {speaking || busy || voice.listening ? (
              <Button type="button" variant="outline" size="lg" className="col-span-2" onClick={stopAll}>
                <Square className="fill-current" aria-hidden />
                Stop
              </Button>
            ) : (
              <>
                <Button type="button" variant="outline" size="lg" onClick={replay} disabled={!reply?.speakable}>
                  <RotateCcw aria-hidden />
                  Replay
                </Button>
                <Button type="button" size="lg" onClick={listen}>
                  <Mic aria-hidden />
                  Ask again
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="col-span-2"
                  onClick={openInCopilot}
                  disabled={!reply?.question}
                >
                  <MessageSquareText aria-hidden />
                  Open in Copilot
                </Button>
              </>
            )}
          </div>
        </section>
      )}

      <div
        className={cn("fixed right-4 z-30 flex items-center gap-2 md:right-6", showPanel && "max-md:hidden")}
        style={{ bottom: "calc(var(--app-bottom) + 1rem)" }}
      >
        {wake.state !== "off" && wake.state !== "blocked" && (
          // Always visible while hands-free is on, with a one-tap off.
          <div
            role="status"
            className="flex items-center gap-1 rounded-full bg-popover py-1 pr-1 pl-2.5 text-xs font-medium elevation-lift ring-1 ring-border"
          >
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full",
                wake.state === "listening" ? "animate-pulse bg-gain" : "bg-muted-foreground",
              )}
            />
            {wake.state === "listening" ? (
              <span>Listening for {name}</span>
            ) : wake.state === "idle" ? (
              <button type="button" onClick={wake.resume} className="min-h-8 rounded-full px-1 underline-offset-4 hover:underline">
                Paused (idle) · Resume
              </button>
            ) : (
              <span className="text-muted-foreground">{name} paused</span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              aria-label={`Stop listening for ${name}`}
              onClick={() => useVoiceStore.getState().setWakeWord(false)}
            >
              <X />
            </Button>
          </div>
        )}
        <div data-tour="voice" className="relative rounded-full">
          <AssistantOrb
            state={orbState}
            className="pointer-events-none absolute -inset-1 size-auto opacity-60 [&_.assistant-orb-core]:opacity-40"
          />
          <MicToggle
            listening={voice.listening}
            onToggle={onMic}
            label={speaking ? `Stop ${name} and speak` : `Talk to ${name}`}
            size="icon-lg"
            variant="outline"
            className={cn(
              // Smaller on laptops; AppShell keeps --mic-space free under every page so it covers nothing.
              "size-13 rounded-full elevation-lift lg:size-11 [&_svg:not([class*='size-'])]:size-5",
              !voice.listening && "bg-popover",
            )}
          />
        </div>
      </div>
    </>
  );
}
