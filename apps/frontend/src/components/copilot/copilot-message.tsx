import {
  AlertCircle,
  Building2,
  BriefcaseBusiness,
  Database,
  FileText,
  Gauge,
  LineChart,
  Newspaper,
  Sparkles,
  Star,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { CopilotMarkdown } from "@/components/copilot/copilot-markdown-lazy";
import { ListenButton } from "@/components/voice/listen-button";
import { cn } from "@/lib/utils";
import type { CopilotMessage as Message, CopilotSource, CopilotToolName } from "@/types/ai";

const SOURCE_ICONS: Record<CopilotToolName, LucideIcon> = {
  getQuote: LineChart,
  getPortfolio: BriefcaseBusiness,
  getWatchlist: Star,
  getCompanyNews: Newspaper,
  searchDocuments: FileText,
  getCompanyReport: Building2,
  getPortfolioRisk: Gauge,
};

export function UserBubble({ content, muted }: { content: string; muted?: boolean }) {
  return (
    <div className="flex justify-end">
      <div
        className={cn(
          "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm whitespace-pre-wrap break-words text-primary-foreground",
          muted && "opacity-70",
        )}
      >
        {content}
      </div>
    </div>
  );
}

function AssistantAvatar() {
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/15">
      <Sparkles className="size-4 text-primary" aria-hidden />
    </div>
  );
}

export function DataUsed({ sources }: { sources: CopilotSource[] }) {
  if (sources.length === 0) {
    return (
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Database className="size-3.5" aria-hidden />
        No live data used for this answer
      </p>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-muted-foreground">Data used:</span>
      {sources.map((source) => {
        const Icon = source.ok ? SOURCE_ICONS[source.tool] : AlertCircle;

        return (
          <span
            key={`${source.tool}:${source.label}`}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
              source.ok
                ? "bg-muted/50 text-foreground"
                : "border-dashed text-muted-foreground line-through decoration-muted-foreground/50",
            )}
            title={source.ok ? undefined : "This data was unavailable"}
          >
            <Icon className="size-3" aria-hidden />
            {source.label}
            {!source.ok && <span className="sr-only"> (unavailable)</span>}
          </span>
        );
      })}
    </div>
  );
}

export function CopilotMessageView({ message }: { message: Message }) {
  if (message.role === "user") {
    return <UserBubble content={message.content} />;
  }

  return (
    <div className="flex gap-3">
      <AssistantAvatar />
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border bg-card px-4 py-3 text-card-foreground">
        <CopilotMarkdown content={message.content} />
        <DataUsed sources={message.sources} />
        <ListenButton text={message.content} label="Listen" playerId={message.id} className="-ml-2 mt-2" />
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex gap-3" role="status" aria-live="polite">
      <AssistantAvatar />
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border bg-card px-4 py-3">
        <span className="sr-only">Copilot is thinking</span>
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="size-2 animate-bounce rounded-full bg-muted-foreground/60"
            style={{ animationDelay: `${delay}ms` }}
            aria-hidden
          />
        ))}
      </div>
    </div>
  );
}
