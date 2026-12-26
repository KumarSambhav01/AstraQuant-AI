"use client";

import { Loader2, RotateCw, Sparkles } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { CopilotMarkdown } from "@/components/copilot/copilot-markdown-lazy";
import { ListenButton } from "@/components/voice/listen-button";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/common/info-tip";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useResearchBrief } from "@/hooks/use-research";
import { getApiErrorMessages } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

/** AI brief, generated only when the user asks. */
export function ResearchBriefCard({ symbol }: { symbol: string }) {
  const brief = useResearchBrief();
  const data = brief.data?.symbol === symbol ? brief.data : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden />
          AI brief
          <InfoTip label="AI brief" hi={GLOSSARY_HI.aiBrief}>
            {GLOSSARY.aiBrief}
          </InfoTip>
        </CardTitle>
        <CardDescription>
          Written by AI from this report and recent news only. Not investment advice; no buy or sell recommendations.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {data ? (
          <>
            <CopilotMarkdown content={data.content} />
            <ListenButton text={data.content} label="Listen to the brief" english className="-ml-2" />
            <p className="text-xs text-muted-foreground">
              Generated {formatDateTime(data.generatedAt)}
              {data.cached && " (cached, refreshed every 6 hours)"} ·{" "}
              {data.newsAvailable ? `${data.newsCount} news article${data.newsCount === 1 ? "" : "s"} used` : "news unavailable"}
            </p>
          </>
        ) : brief.isPending ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Writing the brief… this can take up to a minute.
          </div>
        ) : brief.isError ? (
          <div className="space-y-3">
            <FormAlert messages={getApiErrorMessages(brief.error)} />
            <Button variant="outline" onClick={() => brief.mutate(symbol)}>
              <RotateCw />
              Try again
            </Button>
          </div>
        ) : (
          <Button onClick={() => brief.mutate(symbol)}>
            <Sparkles />
            Generate AI brief
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
