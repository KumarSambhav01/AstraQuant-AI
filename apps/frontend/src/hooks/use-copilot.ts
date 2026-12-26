"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getErrorStatus } from "@/hooks/use-stocks";
import { aiService } from "@/services/ai.service";
import { speechPlayer } from "@/lib/voice/speech-player";
import { useVoiceStore } from "@/store/voice.store";
import type {
  CopilotConversation,
  CopilotConversationSummary,
  CopilotSendResult,
  ExplainPagePayload,
} from "@/types/ai";

export const copilotKeys = {
  all: ["copilot"] as const,
  list: () => [...copilotKeys.all, "list"] as const,
  conversation: (id: string) => [...copilotKeys.all, "conversation", id] as const,
};

/** 503 (not configured) and other 4xx won't change on an automatic retry. */
function retryServerErrors(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);

  return failureCount < 1 && (status === undefined || (status >= 500 && status !== 503));
}

const byUpdatedDesc = (a: CopilotConversationSummary, b: CopilotConversationSummary) =>
  b.updatedAt.localeCompare(a.updatedAt);

export function useConversations() {
  return useQuery({
    queryKey: copilotKeys.list(),
    queryFn: aiService.listConversations,
    retry: retryServerErrors,
  });
}

export function useConversation(id: string | null) {
  return useQuery({
    queryKey: copilotKeys.conversation(id ?? ""),
    queryFn: () => aiService.getConversation(id as string),
    enabled: id !== null,
    retry: retryServerErrors,
  });
}

/** Put a conversation summary at the top of the cached list. */
function upsertSummary(
  list: CopilotConversationSummary[] | undefined,
  summary: CopilotConversationSummary,
): CopilotConversationSummary[] {
  return [summary, ...(list ?? []).filter((item) => item.id !== summary.id)].sort(byUpdatedDesc);
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: aiService.deleteConversation,
    retry: false,
    onSuccess: (_, id) => {
      queryClient.setQueryData<CopilotConversationSummary[]>(copilotKeys.list(), (list) =>
        list?.filter((item) => item.id !== id),
      );
      queryClient.removeQueries({ queryKey: copilotKeys.conversation(id) });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: copilotKeys.list() }),
  });
}

/**
 * Sends a message. With `id: null` it starts a new conversation, which the
 * backend creates only once the answer arrives (no empty chats on failure).
 */
export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      content,
      documentId,
    }: {
      id: string | null;
      content: string;
      /** Only for a new conversation: limit it to this document. */
      documentId?: string;
    }) => {
      // Auto = the question's language; "answer in English" wins for that answer.
      const language = useVoiceStore.getState().mode;

      return id
        ? aiService.sendMessage(id, content, language)
        : aiService.startConversation(content, documentId, language);
    },
    // Never retried automatically: each attempt counts against the rate limit.
    retry: false,
    onError: () => useVoiceStore.getState().setSpeakNextCopilotAnswer(false),
    onSuccess: (result: CopilotSendResult, { id }) => {
      const voice = useVoiceStore.getState();

      voice.noteReplyLanguage(result.language);

      // The question was dictated: read the answer aloud (Listen shows it playing), in the answer's language.
      if (voice.speakNextCopilotAnswer) {
        voice.setSpeakNextCopilotAnswer(false);
        speechPlayer.play(
          result.assistantMessage.id,
          result.assistantMessage.content,
          result.language ?? voice.language,
          voice.rate,
        );
      }

      queryClient.setQueryData<CopilotConversation>(
        copilotKeys.conversation(result.conversation.id),
        (current) =>
          id && current
            ? {
                ...current,
                ...result.conversation,
                messages: [...current.messages, result.userMessage, result.assistantMessage],
              }
            : id
              ? current
              : {
                  ...result.conversation,
                  messages: [result.userMessage, result.assistantMessage],
                },
      );
      queryClient.setQueryData<CopilotConversationSummary[]>(copilotKeys.list(), (list) =>
        upsertSummary(list, result.conversation),
      );
    },
  });
}

/** "Explain this page": runs only when the user clicks (never retried: it counts against the AI limit). */
export function useExplainPage() {
  return useMutation({
    mutationFn: (payload: Omit<ExplainPagePayload, "language">) =>
      aiService.explainPage({ ...payload, language: useVoiceStore.getState().mode }),
    retry: false,
  });
}
