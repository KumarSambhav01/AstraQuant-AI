/** Mirrors backend notification-response.dto.ts and alert-response.dto.ts. */

export type NotificationType = "price_alert";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  /** Includes symbol, target and the actual price. */
  message: string;
  symbol: string | null;
  alertId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface PaginatedNotifications {
  items: AppNotification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  unreadCount: number;
}

export type AlertDirection = "above" | "below";
export type AlertStatus = "active" | "triggered";

export interface PriceAlert {
  id: string;
  symbol: string;
  direction: AlertDirection;
  /** Decimal string in `currency`. */
  targetPrice: string;
  /** The stock's own currency (target and triggered price). */
  currency: string;
  status: AlertStatus;
  triggeredAt: string | null;
  triggeredPrice: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
}

export interface AlertsList {
  items: PriceAlert[];
  activeCount: number;
  maxActive: number;
  checkIntervalMinutes: number;
}

export interface CreateAlertPayload {
  symbol: string;
  direction: AlertDirection;
  targetPrice: string;
}
