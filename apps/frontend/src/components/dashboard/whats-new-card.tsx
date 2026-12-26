"use client";

import { Bell, Coins, FileSearch, Gift, Languages, Mic, ShieldAlert, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/store/auth.store";
import { useTourStore } from "@/store/tour.store";

/** Bump with each release note; users who closed an older card see the new one once. */
export const WHATS_NEW_KEY = "2026-12";
/** Accounts made after this release met everything in the tour: they don't get the card. */
const RELEASED_AT = Date.parse("2026-12-26T00:00:00Z");

const ITEMS: { icon: LucideIcon; en: string; hi: string }[] = [
  {
    icon: Coins,
    en: "Indian stocks (NSE, BSE) and amounts in your own currency.",
    hi: "भारतीय शेयर (NSE, BSE) और आपकी अपनी करेंसी में रकम।",
  },
  { icon: ShieldAlert, en: "Risk tab on Portfolio.", hi: "पोर्टफोलियो में जोखिम टैब।" },
  { icon: FileSearch, en: "Research with a plain-words AI brief.", hi: "आसान शब्दों के AI सार के साथ रिसर्च।" },
  { icon: Bell, en: "Price alerts with notifications.", hi: "सूचना के साथ कीमत अलर्ट।" },
  {
    icon: Mic,
    en: "Name your voice assistant, fill forms by voice, and turn on “Answer when I say its name”.",
    hi: "असिस्टेंट का नाम रखें, आवाज़ से फॉर्म भरें, और “नाम लेने पर जवाब दो” चालू करें।",
  },
  {
    icon: Languages,
    en: "Auto language: ask in English or Hindi (or both) and get the answer in the same language.",
    hi: "ऑटो भाषा: अंग्रेज़ी या हिंदी (या दोनों) में पूछें, उसी भाषा में जवाब पाएं।",
  },
];

/** Shown once to existing users (and again from the ? menu). English with Hindi under it. */
export function WhatsNewCard() {
  const user = useAuthStore((s) => s.user);
  const reopened = useTourStore((s) => s.whatsNewOpen);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  if (!user) return null;

  const existing = Date.parse(user.createdAt) < RELEASED_AT;
  const unseen = existing && user.whatsNewSeen !== WHATS_NEW_KEY;

  if (!unseen && !reopened) return null;

  const close = async () => {
    useTourStore.getState().setWhatsNewOpen(false);
    if (user.whatsNewSeen === WHATS_NEW_KEY) return;

    try {
      await updateProfile({ whatsNewSeen: WHATS_NEW_KEY });
    } catch {
      toast.error("Couldn't save that. The card may show again next time.");
    }
  };

  return (
    <Card className="border-l-4 border-l-primary" aria-labelledby="whats-new-title">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle id="whats-new-title" className="flex items-center gap-2">
            <Gift className="size-4 text-primary" aria-hidden />
            What&apos;s new <span lang="hi" className="font-normal text-muted-foreground">· नया क्या है</span>
          </CardTitle>
          <CardDescription>
            Replay the tour from the ? menu to see where everything is.{" "}
            <span lang="hi">पूरा टूर ? मेनू से फिर देखें।</span>
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={close} aria-label="Close What's new">
          <X />
          <span className="hidden sm:inline">Got it</span>
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="stagger grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3">
          {ITEMS.map(({ icon: Icon, en, hi }) => (
            <li key={en} className="flex gap-3 rounded-lg border bg-card p-3 text-sm">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                {en}
                <span lang="hi" className="mt-0.5 block text-xs text-muted-foreground">
                  {hi}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
