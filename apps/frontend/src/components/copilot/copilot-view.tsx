"use client";

import { useEffect, useRef, useState } from "react";
import { History, Plus, RotateCw, Sparkles, X } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { QueryError } from "@/components/common/query-error";
import { ConversationList } from "@/components/copilot/conversation-list";
import { CopilotComposer } from "@/components/copilot/copilot-composer";
import {
  CopilotMessageView,
  TypingIndicator,
  UserBubble,
} from "@/components/copilot/copilot-message";
import { DeleteConversationDialog } from "@/components/copilot/delete-conversation-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useConversation,
  useConversations,
  useSendMessage,
} from "@/hooks/use-copilot";
import { getErrorStatus } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";
import type { CopilotConversationSummary } from "@/types/ai";

const SUGGESTED_QUESTIONS = [
  "How is my portfolio doing today?",
  "How are the stocks on my watchlist moving?",
  "Summarise this week's news for AAPL",
  "What does a P/E ratio tell me, and what are its limits?",
];

/** A message being answered, or one that failed and can be retried. */
interface PendingMessage {
  conversationId: string | null;
  content: string;
  errors: string[] | null;
}

export function CopilotView() {
  const conversations = useConversations();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingMessage | null>(null);
  const [toDelete, setToDelete] = useState<CopilotConversationSummary | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const conversation = useConversation(activeId);
  const sendMessage = useSendMessage();
  const busy = pending !== null && pending.errors === null;

  const scrollRef = useRef<HTMLDivElement>(null);
  const messageCount = conversation.data?.messages.length ?? 0;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messageCount, pending, activeId]);

  const send = async (content: string, conversationId: string | null) => {
    setPending({ conversationId, content, errors: null });

    try {
      const result = await sendMessage.mutateAsync({ id: conversationId, content });

      setActiveId(result.conversation.id);
      setPending(null);
    } catch (error) {
      setPending((current) =>
        current ? { ...current, errors: getApiErrorMessages(error) } : current,
      );
    }
  };

  const select = (id: string | null) => {
    if (busy) return;

    setActiveId(id);
    setHistoryOpen(false);
    // A failed message belongs to the conversation it was sent from.
    setPending((current) => (current && current.conversationId === id ? current : null));
  };

  const list = (
    <ConversationList
      activeId={activeId}
      onSelect={select}
      onNew={() => select(null)}
      onDelete={setToDelete}
    />
  );

  // The whole feature is off (503: no API key) or the list can't load at all.
  if (conversations.isError && getErrorStatus(conversations.error) === 503) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-4 p-6">
        <h1 className="text-2xl font-semibold tracking-tight">AI Copilot</h1>
        <QueryError
          error={conversations.error}
          onRetry={() => conversations.refetch()}
          retrying={conversations.isFetching}
        />
      </div>
    );
  }

  const showPending = pending !== null && pending.conversationId === activeId;
  const isEmpty = activeId === null || (conversation.isSuccess && messageCount === 0);

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0">
      <aside className="hidden w-64 shrink-0 border-r md:block">{list}</aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-6">
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            onClick={() => setHistoryOpen(true)}
            aria-label="Show conversations"
          >
            <History />
          </Button>
          <h1 className="min-w-0 flex-1 truncate font-semibold">
            {conversation.data?.title ?? "AI Copilot"}
          </h1>
          <Button variant="outline" size="sm" className="md:hidden" onClick={() => select(null)} disabled={busy}>
            <Plus />
            New
          </Button>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl space-y-5 px-3 py-6 md:px-6">
            {activeId && conversation.isPending ? (
              <div className="space-y-4">
                <Skeleton className="ml-auto h-10 w-2/3" />
                <Skeleton className="h-28 w-full" />
              </div>
            ) : activeId && conversation.isError ? (
              <QueryError
                error={conversation.error}
                onRetry={() => conversation.refetch()}
                retrying={conversation.isFetching}
              />
            ) : (
              <>
                {isEmpty && !showPending && (
                  <Welcome onPick={(question) => void send(question, activeId)} disabled={busy} />
                )}

                {conversation.data?.messages.map((message) => (
                  <CopilotMessageView key={message.id} message={message} />
                ))}

                {showPending && (
                  <>
                    <UserBubble content={pending.content} muted={pending.errors !== null} />
                    {pending.errors === null ? (
                      <TypingIndicator />
                    ) : (
                      <div className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                        <FormAlert messages={pending.errors} />
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => void send(pending.content, pending.conversationId)}>
                            <RotateCw />
                            Retry
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setPending(null)}>
                            <X />
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t bg-background px-3 py-3 md:px-6">
          <div className="mx-auto w-full max-w-3xl">
            <CopilotComposer
              busy={busy}
              onSend={(content) => void send(content, activeId)}
            />
          </div>
        </div>
      </section>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="border-b">
            <SheetTitle>Conversations</SheetTitle>
          </SheetHeader>
          {list}
        </SheetContent>
      </Sheet>

      <DeleteConversationDialog
        conversation={toDelete}
        onClose={() => setToDelete(null)}
        onDeleted={(id) => {
          if (id === activeId) select(null);
          setPending((current) => (current?.conversationId === id ? null : current));
        }}
      />
    </div>
  );
}

function Welcome({ onPick, disabled }: { onPick: (question: string) => void; disabled: boolean }) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/15">
        <Sparkles className="size-6 text-primary" />
      </div>
      <h2 className="text-lg font-semibold">Ask AstraQuant Copilot</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Answers use live quotes, your portfolio, your watchlist and recent company news. It explains; it
        doesn&apos;t tell you what to buy or sell.
      </p>
      <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
        {SUGGESTED_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onPick(question)}
            className="rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-accent disabled:opacity-50"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}
