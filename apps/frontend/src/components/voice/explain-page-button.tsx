"use client";

import { useState } from "react";
import { Loader2, RotateCw, Sparkles } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { DataUsed } from "@/components/copilot/copilot-message";
import { CopilotMarkdown } from "@/components/copilot/copilot-markdown-lazy";
import { ListenButton } from "@/components/voice/listen-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useExplainPage } from "@/hooks/use-copilot";
import { getApiErrorMessages } from "@/lib/api";
import { speechPlayer } from "@/lib/voice/speech-player";
import { cn } from "@/lib/utils";
import type { ExplainPage } from "@/types/ai";

const TITLES: Record<ExplainPage, string> = {
  overview: "Your overview, explained",
  portfolio: "Your portfolio, explained",
  risk: "Your portfolio risk, explained",
  markets: "Today's markets, explained",
  stock: "This stock, explained",
  research: "This report, explained",
  watchlist: "Your watchlist, explained",
  news: "This page, explained",
  documents: "This page, explained",
  copilot: "This page, explained",
  notifications: "This page, explained",
  alerts: "This page, explained",
  settings: "This page, explained",
};

interface ExplainPageButtonProps {
  page: ExplainPage;
  /** Required for the stock and research pages. */
  symbol?: string;
  className?: string;
}

/**
 * "Explain this page": a short plain-words explanation (max ~120 words) from
 * the Copilot, with its live data tools and the shared AI limit. Nothing is
 * requested until the button is clicked.
 */
export function ExplainPageButton({ page, symbol, className }: ExplainPageButtonProps) {
  const [open, setOpen] = useState(false);
  const explain = useExplainPage();
  const data =
    explain.data?.page === page && (explain.data.symbol ?? undefined) === symbol ? explain.data : undefined;

  const run = () => explain.mutate({ page, ...(symbol ? { symbol } : {}) });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn("shrink-0", className)}
        onClick={() => {
          setOpen(true);
          if (!data && !explain.isPending) run();
        }}
      >
        <Sparkles aria-hidden />
        Explain this page
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) speechPlayer.stop();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" aria-hidden />
              {TITLES[page]}
              {symbol && page !== "markets" && <span className="text-muted-foreground">· {symbol}</span>}
            </DialogTitle>
            <DialogDescription>
              A short explanation from AI Copilot using your live data. AI can be wrong. Not financial advice.
            </DialogDescription>
          </DialogHeader>

          <div aria-live="polite" aria-busy={explain.isPending}>
            {data ? (
              <div className="space-y-2">
                <CopilotMarkdown content={data.text} />
                <DataUsed sources={data.sources} />
                <div className="-ml-2 flex flex-wrap items-center gap-1">
                  <ListenButton text={data.text} label="Listen" />
                  <Button type="button" variant="ghost" size="sm" onClick={run} disabled={explain.isPending}>
                    <RotateCw aria-hidden />
                    Refresh
                  </Button>
                </div>
              </div>
            ) : explain.isPending ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Reading your data and writing a short explanation…
              </p>
            ) : explain.isError ? (
              <div className="space-y-3">
                <FormAlert messages={getApiErrorMessages(explain.error)} />
                <Button type="button" variant="outline" onClick={run}>
                  <RotateCw aria-hidden />
                  Try again
                </Button>
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
