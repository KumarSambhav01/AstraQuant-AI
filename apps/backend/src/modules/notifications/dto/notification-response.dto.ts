import { ApiProperty } from '@nestjs/swagger';

import { NotificationType } from '../notifications.constants';

export class NotificationResponse {
  @ApiProperty({ example: '665f1c2e9b1e8a0012345678' })
  id!: string;

  @ApiProperty({ enum: NotificationType })
  type!: NotificationType;

  @ApiProperty({ example: 'AAPL price alert' })
  title!: string;

  @ApiProperty({
    example: 'AAPL is at $201.35, at or above your target of $200.00.',
  })
  message!: string;

  @ApiProperty({ type: String, nullable: true, example: 'AAPL' })
  symbol!: string | null;

  @ApiProperty({ type: String, nullable: true })
  alertId!: string | null;

  @ApiProperty()
  read!: boolean;

  @ApiProperty({ type: String, nullable: true })
  readAt!: string | null;

  @ApiProperty({ example: '2026-12-26T10:00:00.000Z' })
  createdAt!: string;
}

export class NotificationsPagination {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;

  @ApiProperty()
  hasNextPage!: boolean;

  @ApiProperty()
  hasPreviousPage!: boolean;
}

export class PaginatedNotificationsResponse {
  @ApiProperty({ type: [NotificationResponse] })
  items!: NotificationResponse[];

  @ApiProperty({ type: NotificationsPagination })
  pagination!: NotificationsPagination;

  @ApiProperty({ example: 2, description: 'Unread notifications in total' })
  unreadCount!: number;
}

export class UnreadCountResponse {
  @ApiProperty({ example: 2 })
  count!: number;
}

export class MarkAllReadResponse {
  @ApiProperty({ example: 2, description: 'Notifications marked read now' })
  updated!: number;
}
