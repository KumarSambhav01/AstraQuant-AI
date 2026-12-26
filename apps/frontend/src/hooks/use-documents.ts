"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getErrorStatus } from "@/hooks/use-stocks";
import { documentsService } from "@/services/documents.service";
import type { UserDocument } from "@/types/documents";

export const documentKeys = {
  all: ["documents"] as const,
  list: () => [...documentKeys.all, "list"] as const,
  detail: (id: string) => [...documentKeys.all, "detail", id] as const,
};

/** How often to poll while a document is still being indexed. */
const PROCESSING_POLL_MS = 3_000;

function retryServerErrors(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);

  return failureCount < 1 && (status === undefined || (status >= 500 && status !== 503));
}

/** The user's documents; polls while any of them is processing. */
export function useDocuments() {
  return useQuery({
    queryKey: documentKeys.list(),
    queryFn: documentsService.list,
    retry: retryServerErrors,
    refetchInterval: (query) =>
      query.state.data?.some((doc) => doc.status === "processing") ? PROCESSING_POLL_MS : false,
  });
}

export function useDocument(id: string | null) {
  return useQuery({
    queryKey: documentKeys.detail(id ?? ""),
    queryFn: () => documentsService.get(id as string),
    enabled: id !== null,
    retry: retryServerErrors,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, onProgress }: { file: File; onProgress?: (percent: number) => void }) =>
      documentsService.upload(file, onProgress),
    retry: false,
    onSuccess: (doc) => {
      queryClient.setQueryData<UserDocument[]>(documentKeys.list(), (list) => [
        doc,
        ...(list ?? []).filter((item) => item.id !== doc.id),
      ]);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: documentKeys.list() }),
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: documentsService.remove,
    retry: false,
    onSuccess: (_, id) => {
      queryClient.setQueryData<UserDocument[]>(documentKeys.list(), (list) =>
        list?.filter((item) => item.id !== id),
      );
      queryClient.removeQueries({ queryKey: documentKeys.detail(id) });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: documentKeys.list() }),
  });
}
