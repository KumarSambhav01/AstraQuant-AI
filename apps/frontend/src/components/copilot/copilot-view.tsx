"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, FileText, History, Plus, RotateCw, X } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { QueryError } from "@/components/common/query-error";
import { ConversationList } from "@/components/copilot/conversation-list";
import { CopilotContextPanel } from "@/components/copilot/context-panel";
import { CopilotComposer } from "@/components/copilot/copilot-composer";
import {
  CopilotMessageView,
  TypingIndicator,
  UserBubble,
} from "@/components/copilot/copilot-message";
import { DeleteConversationDialog } from "@/components/copilot/delete-conversation-dialog";
import { AssistantOrb } from "@/components/voice/assistant-orb";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import {
  useConversation,
  useConversations,
  useSendMessage,
} from "@/hooks/use-copilot";
import { useDocument } from "@/hooks/use-documents";
import { getErrorStatus } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";
import type { CopilotConversationSummary } from "@/types/ai";

const SUGGESTED_QUESTIONS = [
  "How is my portfolio doing today?",
  "How are the stocks on my watchlist moving?",
  "Summarise this week's news for AAPL",
  "What does a P/E ratio tell me, and what are its limits?",
];

const DOCUMENT_QUESTIONS = [
  "Summarise this document",
  "What are the main risks it mentions?",
  "What does it report for revenue and profit?",
  "What does it say about the outlook?",
];

/** A message being answered, or one that failed and can be retried. */
interface PendingMessage {
  conversationId: string | null;
  content: string;
  errors: string[] | null;
}

export function CopilotView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const conversations = useConversations();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingMessage | null>(null);
  const [toDelete, setToDelete] = useState<CopilotConversationSummary | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const conversation = useConversation(activeId);
  const sendMessage = useSendMessage();
  const busy = pending !== null && pending.errors === null;

  // "Ask about this document" opens /copilot?document=<id>: new chats are limited to it.
  const requestedDocumentId = searchParams.get("document");
  const scopedDocument = useDocument(activeId === null ? requestedDocumentId : null);
  const scopedReady =
    activeId === null && scopedDocument.data?.status === "ready" ? scopedDocument.data : null;
  const clearDocumentScope = () => router.replace(ROUTES.copilot);

  const scrollRef = useRef<HTMLDivElement>(null);
  const messageCount = conversation.data?.messages.length ?? 0;

  useEffect(() => {
    // The welcome screen starts at its top.
    if (messageCount === 0 && !pending) return;

    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messageCount, pending, activeId]);

  const send = async (content: string, conversationId: string | null) => {
    setPending({ conversationId, content, errors: null });

    try {
      const result = await sendMessage.mutateAsync({
        id: conversationId,
        content,
        documentId: conversationId === null ? scopedReady?.id : undefined,
      });

      setActiveId(result.conversation.id);
      setPending(null);
      // The new chat keeps its document; "New" afterwards starts a general chat.
      if (conversationId === null && requestedDocumentId) clearDocumentScope();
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
    // Full height between the top bar and the phone bottom bar (which steps aside, and
    // --app-bottom drops to 0, while the keyboard is open, so the input sits right above it).
    <div className="flex h-[calc(100dvh-var(--app-header)-var(--app-bottom))] min-h-0">
      <aside className="hidden w-64 shrink-0 border-r bg-sidebar/60 md:block">{list}</aside>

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
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h1 className="min-w-0 truncate font-semibold">
              {activeId ? (conversation.data?.title ?? "AI Copilot") : "AI Copilot"}
            </h1>
            {(() => {
              const fileName = activeId
                ? conversation.data?.document?.fileName
                : scopedReady?.fileName;

              return fileName ? <DocumentChip fileName={fileName} /> : null;
            })()}
          </div>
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
                {activeId === null && requestedDocumentId && (
                  <DocumentScopeNotice
                    loading={scopedDocument.isPending}
                    fileName={scopedReady?.fileName ?? null}
                    problem={
                      scopedDocument.isError
                        ? getApiErrorMessages(scopedDocument.error)
                        : scopedDocument.data && scopedDocument.data.status !== "ready"
                          ? [
                              scopedDocument.data.status === "processing"
                                ? "This document is still being processed. Try again in a moment."
                                : "This document failed to process, so it can't be searched.",
                            ]
                          : null
                    }
                    onClear={clearDocumentScope}
                    disabled={busy}
                  />
                )}

                {isEmpty && !showPending && (
                  <Welcome
                    onPick={(question) => void send(question, activeId)}
                    disabled={busy || (requestedDocumentId !== null && activeId === null && !scopedReady)}
                    documentName={activeId === null ? (scopedReady?.fileName ?? null) : null}
                  />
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

      <CopilotContextPanel />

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

function DocumentChip({ fileName }: { fileName: string }) {
  return (
    <span
      className="inline-flex min-w-0 max-w-[50%] shrink items-center gap-1 rounded-full border bg-muted/50 px-2 py-0.5 text-xs text-muted-foreground"
      title={fileName}
    >
      <FileText className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{fileName}</span>
    </span>
  );
}

interface DocumentScopeNoticeProps {
  loading: boolean;
  fileName: string | null;
  problem: string[] | null;
  onClear: () => void;
  disabled: boolean;
}

/** Shows which document a new chat is limited to, or why it can't be. */
function DocumentScopeNotice({ loading, fileName, problem, onClear, disabled }: DocumentScopeNoticeProps) {
  if (loading) return <Skeleton className="h-14 w-full rounded-xl" />;

  return (
    <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-3">
      <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        {problem ? (
          <FormAlert messages={problem} />
        ) : (
          <>
            <p className="font-medium">
              Asking about <span className="break-all">{fileName}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              Answers come only from this document and cite its pages. If it doesn&apos;t cover your
              question, the Copilot will say so.
            </p>
          </>
        )}
      </div>
      <Button variant="ghost" size="sm" onClick={onClear} disabled={disabled}>
        <X />
        {problem ? "Close" : "Ask about anything"}
      </Button>
    </div>
  );
}

function Welcome({
  onPick,
  disabled,
  documentName,
}: {
  onPick: (question: string) => void;
  disabled: boolean;
  documentName: string | null;
}) {
  const questions = documentName ? DOCUMENT_QUESTIONS : SUGGESTED_QUESTIONS;

  return (
    <div className="flex flex-col items-center py-4 text-center sm:py-8">
      <div className="relative mb-5 flex size-20 items-center justify-center">
        <span aria-hidden className="absolute -inset-6 rounded-full bg-primary/20 blur-3xl" />
        <AssistantOrb state="idle" className="size-16 sm:size-20" />
      </div>
      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
        {documentName ? "Ask about your document" : "How can I help with your investments?"}
      </h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {documentName
          ? "Answers quote the document with its file name and page."
          : "Answers use live quotes, your portfolio, your watchlist, recent company news and your uploaded documents."}{" "}
        It explains; it doesn&apos;t tell you what to buy or sell.
      </p>
      <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
        {questions.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onPick(question)}
            className="flex min-h-12 items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
          >
            {question}
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
