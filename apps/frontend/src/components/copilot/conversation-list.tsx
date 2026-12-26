"use client";

import { FileText, MessageSquare, Plus, Trash2 } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useConversations } from "@/hooks/use-copilot";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CopilotConversationSummary } from "@/types/ai";

interface ConversationListProps {
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (conversation: CopilotConversationSummary) => void;
}

export function ConversationList({ activeId, onSelect, onNew, onDelete }: ConversationListProps) {
  const query = useConversations();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-3">
        <Button className="w-full" onClick={onNew}>
          <Plus />
          New chat
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {query.isPending ? (
          <div className="space-y-2 px-1">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="px-1">
            <QueryError error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
          </div>
        ) : query.data.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">
            No conversations yet. Ask a question to start one.
          </p>
        ) : (
          <ul className="space-y-1" aria-label="Conversations">
            {query.data.map((conversation) => {
              const active = conversation.id === activeId;

              return (
                <li key={conversation.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 pr-9 text-left text-sm transition-colors",
                      active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                    )}
                  >
                    {conversation.document ? (
                      <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    ) : (
                      <MessageSquare className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{conversation.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {conversation.document
                          ? `${conversation.document.fileName} · `
                          : ""}
                        {formatDateTime(conversation.updatedAt)}
                      </span>
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onDelete(conversation)}
                    className="absolute top-1.5 right-1 text-muted-foreground opacity-100 hover:text-destructive md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    aria-label={`Delete "${conversation.title}"`}
                  >
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
