"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Compass, X } from "lucide-react";

import { SpotIllustration } from "@/components/common/illustration";
import { findTourTarget, TOUR_STEPS } from "@/components/tour/tour-steps";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth.store";
import { useTourStore } from "@/store/tour.store";
import { speechPlayer } from "@/lib/voice/speech-player";
import { TOUR_HINDI, TOUR_OFFER } from "@/lib/voice/hindi";
import { useVoiceStore } from "@/store/voice.store";

const TOUR_PLAYER_ID = "guided-tour";
import type { TourStatus } from "@/types/auth";

const CARD_WIDTH = 320;
const GAP = 12;
const MARGIN = 12;
/** Below this width the step card docks to the bottom of the screen. */
const MOBILE_MAX = 640;

interface Spot {
  rect: DOMRect;
  /** The step fell back to the menu button (sidebar hidden on small screens). */
  viaMenu: boolean;
}

/** Saves tour progress on the profile; a failed save only means the offer may come back. */
function useSaveTourStatus() {
  const updateProfile = useAuthStore((s) => s.updateProfile);

  return useCallback(
    (tourStatus: TourStatus) => {
      updateProfile({ tourStatus }).catch(() => undefined);
    },
    [updateProfile],
  );
}

/** "Take a 1-minute tour" or "Skip", shown once while the profile says the tour is pending. */
function TourOffer() {
  const user = useAuthStore((s) => s.user);
  const { active, offerHandled, start, handleOffer } = useTourStore();
  const save = useSaveTourStatus();
  const welcomeClosed = useTourStore((s) => s.welcomeClosed);
  // Offered after the first-login voice welcome.
  const open =
    user?.tourStatus === "pending" && (user.voiceWelcomeSeen || welcomeClosed) && !offerHandled && !active;
  const voiceHelp = user?.voiceHelp ?? false;

  // Voice help: the offer is read aloud too.
  useEffect(() => {
    if (!open || !voiceHelp) return;

    const voice = useVoiceStore.getState();

    void speechPlayer.speak(
      TOUR_PLAYER_ID,
      voice.language === "hi-IN" ? TOUR_OFFER.hi : TOUR_OFFER.en,
      voice.language,
      voice.rate,
    );
  }, [open, voiceHelp]);

  const skip = () => {
    handleOffer();
    save("skipped");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) skip();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Compass className="size-5" aria-hidden />
          </div>
          <DialogTitle>Welcome to AstraQuant AI</DialogTitle>
          <DialogDescription>
            Eight quick stops: search, portfolio and risk, currency, research, alerts, the AI Copilot, voice, and
            your assistant&apos;s name.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={skip}>
            Skip
          </Button>
          <Button onClick={start} autoFocus>
            Take a 1-minute tour
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The 8-step spotlight tour over the real controls. */
function TourSteps() {
  const { active, step, goTo, stop } = useTourStore();
  const save = useSaveTourStatus();
  const [spot, setSpot] = useState<Spot | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();

  const current = TOUR_STEPS[step];
  const voiceLanguage = useVoiceStore((s) => s.language);
  const last = step === TOUR_STEPS.length - 1;
  const voiceHelp = useAuthStore((s) => s.user?.voiceHelp ?? false);

  // Voice help: each step is read aloud (title and sentence, English text).
  useEffect(() => {
    if (!active || !current || !voiceHelp) return;

    const voice = useVoiceStore.getState();

    const hindi = voice.language === "hi-IN" ? TOUR_HINDI[current.id] : undefined;

    void speechPlayer.speak(
      TOUR_PLAYER_ID,
      hindi ? `${hindi.title}। ${hindi.body}` : `${current.title}. ${current.body}`,
      // A step without a translation is read in English with an English voice.
      voice.language === "hi-IN" && !hindi ? "en-IN" : voice.language,
      voice.rate,
    );
  }, [active, current, voiceHelp]);

  const finish = useCallback(
    (status: TourStatus) => {
      if (speechPlayer.getSnapshot().ownerId === TOUR_PLAYER_ID) speechPlayer.stop();
      stop();
      save(status);
    },
    [save, stop],
  );

  // Find and follow the highlighted control (resize, scroll, layout changes).
  useEffect(() => {
    if (!active || !current) return;

    const target = findTourTarget(current.targets);
    let frame = 0;

    target?.scrollIntoView({ block: "nearest", inline: "nearest" });

    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setViewport({ width: window.innerWidth, height: window.innerHeight });
        setSpot(
          target
            ? { rect: target.getBoundingClientRect(), viaMenu: target.dataset.tour === "menu" }
            : null,
        );
      });
    };

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);

    const observer = target ? new ResizeObserver(measure) : null;

    if (target) observer?.observe(target);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      observer?.disconnect();
    };
  }, [active, current]);

  // Keyboard: Esc skips, ←/→ move. Focus follows the step card.
  useEffect(() => {
    if (!active) return;

    cardRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish("skipped");
      } else if (event.key === "ArrowRight") {
        if (last) finish("completed");
        else goTo(step + 1);
      } else if (event.key === "ArrowLeft" && step > 0) {
        goTo(step - 1);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish, goTo, last, step]);

  if (!active || !current) return null;

  const mobile = viewport.width > 0 && viewport.width < MOBILE_MAX;
  const rect = spot?.rect;
  let cardStyle: React.CSSProperties | undefined;

  if (rect && !mobile && viewport.width > 0) {
    const roomRight = viewport.width - rect.right;

    if (rect.left < viewport.width / 3 && roomRight > CARD_WIDTH + GAP + MARGIN && rect.height < 80) {
      // Sidebar items: beside the control.
      cardStyle = {
        left: rect.right + GAP,
        top: Math.min(Math.max(MARGIN, rect.top - 8), viewport.height - 200),
      };
    } else {
      const left = Math.min(Math.max(MARGIN, rect.left), viewport.width - CARD_WIDTH - MARGIN);

      cardStyle =
        rect.bottom + 200 < viewport.height
          ? { left, top: rect.bottom + GAP }
          : { left, bottom: viewport.height - rect.top + GAP };
    }
  }

  const body = spot?.viaMenu ? `${current.body} Tap More to find ${current.title}.` : current.body;
  // Hindi under the English when the voice language is Hindi.
  const hindiStep = voiceLanguage === "hi-IN" ? TOUR_HINDI[current.id] : undefined;

  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      {/* Blocks clicks on the page while the tour is open; the spotlight dims everything else. */}
      {rect ? (
        <div
          aria-hidden
          className="tour-spotlight pointer-events-none fixed rounded-lg"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-[oklch(0.1_0.02_264/55%)]" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        style={cardStyle}
        className={cn(
          "fixed w-[calc(100vw-1.5rem)] max-w-[320px] animate-enter rounded-2xl bg-popover p-4 text-popover-foreground elevation-lift ring-1 ring-border outline-none",
          // Phones: above the bottom bar, so its highlighted items stay visible and tappable-looking.
          mobile && "inset-x-3 bottom-[calc(var(--app-bottom)+0.75rem)] mx-auto max-w-none",
          !cardStyle && !mobile && "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <SpotIllustration icon={current.icon} compact className="-ml-1" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-highlight-text">
              Step {step + 1} of {TOUR_STEPS.length}
            </p>
            <h2 id={titleId} className="mt-0.5 text-base font-semibold">
              {current.title}
            </h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => finish("skipped")} aria-label="Skip tour">
            <X />
          </Button>
        </div>

        <p id={bodyId} className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          {body}
        </p>
        {hindiStep && (
          <p lang="hi" className="mt-1.5 text-sm text-muted-foreground">
            {hindiStep.body}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden>
            {TOUR_STEPS.map((item, index) => (
              <span
                key={item.id}
                className={cn(
                  "size-1.5 rounded-full bg-muted-foreground/30 transition-all duration-200",
                  index === step && "w-4 bg-primary",
                  index < step && "bg-primary/50",
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {step === 0 ? (
              <Button variant="ghost" size="sm" onClick={() => finish("skipped")}>
                Skip
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => goTo(step - 1)}>
                Back
              </Button>
            )}
            <Button size="sm" onClick={() => (last ? finish("completed") : goTo(step + 1))}>
              {last ? "Done" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** First-login offer plus the tour itself; mounted once in the app shell. */
export function GuidedTour() {
  return (
    <>
      <TourOffer />
      <TourSteps />
    </>
  );
}
