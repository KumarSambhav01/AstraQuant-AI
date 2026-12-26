import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';

import { InMemoryModel } from '../../../test/support/in-memory-model';

import { NotificationType } from './notifications.constants';
import { NotificationsService } from './notifications.service';
import type { NotificationDocument } from './schemas/notification.schema';

const USER_A = new Types.ObjectId();
const USER_B = new Types.ObjectId();

function setup() {
  const model = new InMemoryModel();
  const service = new NotificationsService(
    model as unknown as Model<NotificationDocument>,
  );
  let minute = 0;

  const seed = (userId: Types.ObjectId, read = false) =>
    model.seed({
      userId,
      type: NotificationType.PRICE_ALERT,
      title: 'AAPL price alert',
      message: 'AAPL is at $201.00, at or above your target of $200.00.',
      symbol: 'AAPL',
      readAt: read ? new Date() : null,
      createdAt: new Date(Date.UTC(2026, 11, 26, 10, minute++)),
    });

  return { model, service, seed };
}

describe('NotificationsService', () => {
  it('lists the caller’s notifications newest first with pagination and unread count', async () => {
    const { service, seed } = setup();

    seed(USER_A, true);
    seed(USER_A);
    const newest = seed(USER_A);

    seed(USER_B);

    const page = await service.list(USER_A.toString(), { page: 1, limit: 2 });

    expect(page.items).toHaveLength(2);
    expect(page.items[0].id).toBe(newest._id.toString());
    expect(page.pagination).toMatchObject({
      total: 3,
      totalPages: 2,
      hasNextPage: true,
    });
    expect(page.unreadCount).toBe(2);
    await expect(service.countUnread(USER_B.toString())).resolves.toBe(1);
  });

  it('marks one read (idempotently) and all read, only for the caller', async () => {
    const { service, seed, model } = setup();
    const mine = seed(USER_A);
    const theirs = seed(USER_B);

    const read = await service.markRead(USER_A.toString(), mine._id.toString());
    const firstReadAt = read.readAt;

    expect(read.read).toBe(true);
    await expect(
      service.markRead(USER_A.toString(), mine._id.toString()),
    ).resolves.toMatchObject({ readAt: firstReadAt });

    seed(USER_A);
    await expect(service.markAllRead(USER_A.toString())).resolves.toEqual({
      updated: 1,
    });
    expect(model.rows.find((r) => r._id === theirs._id)?.readAt).toBeNull();
  });

  it('returns 404 for another user’s or a malformed id', async () => {
    const { service, seed, model } = setup();
    const theirs = seed(USER_B);

    await expect(
      service.markRead(USER_A.toString(), theirs._id.toString()),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.remove(USER_A.toString(), theirs._id.toString()),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(USER_A.toString(), '123')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(model.rows).toHaveLength(1);
    expect(model.rows[0].readAt).toBeNull();
  });
});
