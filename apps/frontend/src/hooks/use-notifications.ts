"use client";

import axios from "axios";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { alertsService, notificationsService } from "@/services/notifications.service";

/** The bell and /notifications both refresh this often while open. */
export const NOTIFICATIONS_REFRESH_MS = 60_000;

export const notificationKeys = {
  all: ["notifications"] as const,
  unread: () => [...notificationKeys.all, "unread"] as const,
  list: (page: number, limit: number) => [...notificationKeys.all, "list", page, limit] as const,
};

export const alertKeys = {
  all: ["alerts"] as const,
};

/** Retry network/5xx failures once; a 4xx won't change on retry. */
function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  return failureCount < 1 && (status === undefined || status >= 500);
}

export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unread(),
    queryFn: notificationsService.unreadCount,
    refetchInterval: NOTIFICATIONS_REFRESH_MS,
    staleTime: 30_000,
    retry: retryUnlessClientError,
  });
}

/** `enabled: false` (closed bell dropdown) skips fetching and polling. */
export function useNotifications(page: number, limit: number, enabled = true) {
  return useQuery({
    queryKey: notificationKeys.list(page, limit),
    queryFn: () => notificationsService.list(page, limit),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: NOTIFICATIONS_REFRESH_MS,
    staleTime: 30_000,
    retry: retryUnlessClientError,
  });
}

function useInvalidateNotifications() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications();

  return useMutation({
    mutationFn: notificationsService.markRead,
    retry: false,
    onSettled: invalidate,
  });
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateNotifications();

  return useMutation({
    mutationFn: notificationsService.markAllRead,
    retry: false,
    onSettled: invalidate,
  });
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications();

  return useMutation({
    mutationFn: notificationsService.remove,
    retry: false,
    onSettled: invalidate,
  });
}

export function useAlerts() {
  return useQuery({
    queryKey: alertKeys.all,
    queryFn: alertsService.list,
    // Alerts can fire on the server: pick that up while the tab is open.
    refetchInterval: NOTIFICATIONS_REFRESH_MS,
    retry: retryUnlessClientError,
  });
}

/** Creating can fire the alert at once, which also adds a notification. */
export function useCreateAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: alertsService.create,
    retry: false,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: alertKeys.all }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
      ]),
  });
}

export function useDeleteAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: alertsService.remove,
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: alertKeys.all }),
  });
}
