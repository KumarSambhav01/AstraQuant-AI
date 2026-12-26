"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getErrorStatus } from "@/hooks/use-stocks";
import { aiService } from "@/services/ai.service";
import type {
  CopilotConversation,
  CopilotConversationSummary,
  CopilotSendResult,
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
    }) =>
      id ? aiService.sendMessage(id, content) : aiService.startConversation(content, documentId),
    // Never retried automatically: each attempt counts against the rate limit.
    retry: false,
    onSuccess: (result: CopilotSendResult, { id }) => {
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
