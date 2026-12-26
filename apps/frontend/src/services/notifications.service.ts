import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  AlertsList,
  AppNotification,
  CreateAlertPayload,
  PaginatedNotifications,
  PriceAlert,
} from "@/types/notifications";

export const notificationsService = {
  list: (page: number, limit: number): Promise<PaginatedNotifications> =>
    unwrap(
      apiClient.get<ApiResponse<PaginatedNotifications>>("/notifications", {
        params: { page, limit },
      }),
    ),

  unreadCount: async (): Promise<number> =>
    (await unwrap(apiClient.get<ApiResponse<{ count: number }>>("/notifications/unread-count")))
      .count,

  markRead: (id: string): Promise<AppNotification> =>
    unwrap(
      apiClient.patch<ApiResponse<AppNotification>>(
        `/notifications/${encodeURIComponent(id)}/read`,
      ),
    ),

  markAllRead: (): Promise<{ updated: number }> =>
    unwrap(apiClient.patch<ApiResponse<{ updated: number }>>("/notifications/read-all")),

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/notifications/${encodeURIComponent(id)}`);
  },
};

export const alertsService = {
  list: (): Promise<AlertsList> => unwrap(apiClient.get<ApiResponse<AlertsList>>("/alerts")),

  create: (payload: CreateAlertPayload): Promise<PriceAlert> =>
    unwrap(apiClient.post<ApiResponse<PriceAlert>>("/alerts", payload)),

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/alerts/${encodeURIComponent(id)}`);
  },
};
