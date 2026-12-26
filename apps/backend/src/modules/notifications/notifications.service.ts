import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';

import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import {
  NotificationResponse,
  PaginatedNotificationsResponse,
} from './dto/notification-response.dto';
import {
  NOTIFICATIONS_PAGINATION,
  NotificationType,
} from './notifications.constants';
import {
  Notification,
  NotificationDocument,
} from './schemas/notification.schema';

interface StoredNotification {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  symbol?: string;
  alertId?: Types.ObjectId;
  readAt?: Date | null;
  createdAt: Date;
}

export interface CreateNotificationInput {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  symbol?: string;
  alertId?: Types.ObjectId;
}

/** Every query is scoped by the authenticated user's id. */
@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
  ) {}

  /** Used by other modules (price alerts), optionally inside their transaction. */
  async create(
    input: CreateNotificationInput,
    session?: ClientSession,
  ): Promise<void> {
    await this.notificationModel.create([{ ...input, readAt: null }], {
      session,
    });
  }

  async list(
    userId: string,
    query: ListNotificationsQueryDto,
  ): Promise<PaginatedNotificationsResponse> {
    const ownerId = new Types.ObjectId(userId);
    const page = query.page ?? NOTIFICATIONS_PAGINATION.DEFAULT_PAGE;
    const limit = query.limit ?? NOTIFICATIONS_PAGINATION.DEFAULT_LIMIT;

    const [items, total, unreadCount] = await Promise.all([
      this.notificationModel
        .find({ userId: ownerId })
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<StoredNotification[]>()
        .exec(),
      this.notificationModel.countDocuments({ userId: ownerId }).exec(),
      this.countUnreadFor(ownerId),
    ]);
    const totalPages = Math.ceil(total / limit);

    return {
      items: items.map((item) => this.toResponse(item)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
      unreadCount,
    };
  }

  async countUnread(userId: string): Promise<number> {
    return this.countUnreadFor(new Types.ObjectId(userId));
  }

  /** Idempotent: an already-read notification keeps its first readAt. */
  async markRead(userId: string, id: string): Promise<NotificationResponse> {
    const ownerId = new Types.ObjectId(userId);
    const notificationId = this.parseId(id);

    await this.notificationModel
      .updateOne(
        { _id: notificationId, userId: ownerId, readAt: null },
        { $set: { readAt: new Date() } },
      )
      .exec();

    const notification = await this.notificationModel
      .findOne({ _id: notificationId, userId: ownerId })
      .lean<StoredNotification>()
      .exec();

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return this.toResponse(notification);
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const result = await this.notificationModel
      .updateMany(
        { userId: new Types.ObjectId(userId), readAt: null },
        { $set: { readAt: new Date() } },
      )
      .exec();

    return { updated: result.modifiedCount };
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.notificationModel
      .deleteOne({ _id: this.parseId(id), userId: new Types.ObjectId(userId) })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException('Notification not found');
    }
  }

  private countUnreadFor(ownerId: Types.ObjectId): Promise<number> {
    return this.notificationModel
      .countDocuments({ userId: ownerId, readAt: null })
      .exec();
  }

  /** Malformed ids are reported like foreign ones: 404. */
  private parseId(id: string): Types.ObjectId {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new NotFoundException('Notification not found');
    }

    return new Types.ObjectId(id);
  }

  private toResponse(item: StoredNotification): NotificationResponse {
    return {
      id: item._id.toString(),
      type: item.type,
      title: item.title,
      message: item.message,
      symbol: item.symbol ?? null,
      alertId: item.alertId ? item.alertId.toString() : null,
      read: Boolean(item.readAt),
      readAt: item.readAt ? item.readAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    };
  }
}
