import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import type { Connection, Model } from 'mongoose';

// The real modules pull in env validation; only these pieces are needed.
jest.mock('../market-data', () => ({ MarketDataService: class {} }));
jest.mock('../notifications', () => ({
  ...jest.requireActual<object>('../notifications/notifications.service'),
  ...jest.requireActual<object>('../notifications/notifications.constants'),
}));

import {
  InMemoryModel,
  fakeConnection,
} from '../../../test/support/in-memory-model';
import type { MarketDataService } from '../market-data';
import { NotificationsService } from '../notifications/notifications.service';
import type { NotificationDocument } from '../notifications/schemas/notification.schema';
import { toDecimal } from '../portfolio/portfolio-decimal';

import { AlertDirection, AlertStatus } from './alerts.constants';
import { AlertsService, StoredAlert } from './alerts.service';
import type { PriceAlertDocument } from './schemas/price-alert.schema';

const USER_A = new Types.ObjectId().toString();
const USER_B = new Types.ObjectId().toString();

const quote = (price: number, stale = false) => ({
  data: { symbol: 'AAPL', price },
  stale,
  fetchedAt: new Date().toISOString(),
});

function setup(price = 190, stale = false) {
  const alerts = new InMemoryModel({
    fields: ['userId', 'symbol', 'direction', 'targetPrice'],
    when: (row) => row.status === AlertStatus.ACTIVE,
  });
  const notifications = new InMemoryModel({
    fields: ['alertId'],
    when: (row) => row.alertId !== undefined,
  });
  const marketData = {
    getQuoteWithFallback: jest.fn(() => Promise.resolve(quote(price, stale))),
  };
  const notificationsService = new NotificationsService(
    notifications as unknown as Model<NotificationDocument>,
  );
  const service = new AlertsService(
    alerts as unknown as Model<PriceAlertDocument>,
    fakeConnection() as unknown as Connection,
    marketData as unknown as MarketDataService,
    notificationsService,
  );

  return { service, alerts, notifications, marketData };
}

const seedAlert = (
  alerts: InMemoryModel,
  userId: string,
  overrides: Partial<Record<string, unknown>> = {},
) =>
  alerts.seed({
    userId: new Types.ObjectId(userId),
    symbol: 'AAPL',
    direction: AlertDirection.ABOVE,
    targetPrice: Types.Decimal128.fromString('200'),
    status: AlertStatus.ACTIVE,
    triggeredAt: null,
    triggeredPrice: null,
    lastCheckedAt: null,
    ...overrides,
  }) as unknown as StoredAlert;

describe('AlertsService.create', () => {
  it('stores a normalised target, checks once and stays active below target', async () => {
    const { service, alerts, notifications } = setup(190);

    const created = await service.create(USER_A, {
      symbol: 'aapl',
      direction: AlertDirection.ABOVE,
      targetPrice: '200.00',
    });

    expect(created).toMatchObject({
      symbol: 'AAPL',
      targetPrice: '200',
      status: AlertStatus.ACTIVE,
    });
    expect(alerts.rows).toHaveLength(1);
    expect(notifications.rows).toHaveLength(0);
  });

  it('fires immediately when the current price already meets the target', async () => {
    const { service, notifications } = setup(201.35);

    const created = await service.create(USER_A, {
      symbol: 'AAPL',
      direction: AlertDirection.ABOVE,
      targetPrice: '200',
    });

    expect(created).toMatchObject({
      status: AlertStatus.TRIGGERED,
      triggeredPrice: '201.35',
    });
    expect(notifications.rows).toHaveLength(1);
    expect(notifications.rows[0]).toMatchObject({
      symbol: 'AAPL',
      message: 'AAPL is at $201.35, at or above your target of $200.00.',
    });
    expect(String(notifications.rows[0].userId)).toBe(USER_A);
  });

  it("stores an Indian stock's alert in INR and writes the message in rupees", async () => {
    const { service, marketData, notifications } = setup();

    marketData.getQuoteWithFallback.mockResolvedValueOnce({
      data: { symbol: 'TCS.NS', price: 125000.5, currency: 'INR' },
      stale: false,
      fetchedAt: new Date().toISOString(),
    } as never);

    const created = await service.create(USER_A, {
      symbol: 'TCS.NS',
      direction: AlertDirection.ABOVE,
      targetPrice: '120000',
    });

    expect(created).toMatchObject({
      currency: 'INR',
      status: AlertStatus.TRIGGERED,
    });
    expect(notifications.rows[0].message).toBe(
      'TCS.NS is at ₹1,25,000.50, at or above your target of ₹1,20,000.00.',
    );
  });

  it('labels alerts saved before currencies as USD and never compares across currencies', async () => {
    const { service, alerts } = setup();
    const legacy = seedAlert(alerts, USER_A);

    expect((await service.list(USER_A, {})).items[0].currency).toBe('USD');
    // An INR price never fires a USD target.
    await expect(
      service.evaluate([legacy], toDecimal('500'), 'INR'),
    ).resolves.toBe(0);
  });

  it('does not fire on a stale (cached fallback) quote', async () => {
    const { service, notifications } = setup(250, true);

    const created = await service.create(USER_A, {
      symbol: 'AAPL',
      direction: AlertDirection.ABOVE,
      targetPrice: '200',
    });

    expect(created.status).toBe(AlertStatus.ACTIVE);
    expect(notifications.rows).toHaveLength(0);
  });

  it('rejects an exact duplicate of an active alert with 409', async () => {
    const { service, alerts } = setup();

    seedAlert(alerts, USER_A);

    await expect(
      service.create(USER_A, {
        symbol: 'AAPL',
        direction: AlertDirection.ABOVE,
        targetPrice: '200.000',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows the same alert for another user or once the old one triggered', async () => {
    const { service, alerts } = setup();

    seedAlert(alerts, USER_A);
    seedAlert(alerts, USER_B, { status: AlertStatus.TRIGGERED });

    await expect(
      service.create(USER_B, {
        symbol: 'AAPL',
        direction: AlertDirection.ABOVE,
        targetPrice: '200',
      }),
    ).resolves.toMatchObject({ status: AlertStatus.ACTIVE });
  });

  it('allows at most 20 active alerts per user', async () => {
    const { service, alerts, marketData } = setup();

    for (let i = 0; i < 20; i += 1) {
      seedAlert(alerts, USER_A, {
        targetPrice: Types.Decimal128.fromString(String(300 + i)),
      });
    }

    seedAlert(alerts, USER_B, { targetPrice: Types.Decimal128.fromString('1') });

    await expect(
      service.create(USER_A, {
        symbol: 'AAPL',
        direction: AlertDirection.BELOW,
        targetPrice: '100',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(marketData.getQuoteWithFallback).not.toHaveBeenCalled();

    // Another user's alerts don't count.
    await expect(
      service.create(USER_B, {
        symbol: 'AAPL',
        direction: AlertDirection.BELOW,
        targetPrice: '100',
      }),
    ).resolves.toBeDefined();
  });

  it('rejects an unknown symbol with 400 and passes provider errors through', async () => {
    const { service, marketData, alerts } = setup();

    marketData.getQuoteWithFallback.mockRejectedValueOnce(
      new NotFoundException('No market data found for ZZZZ'),
    );
    await expect(
      service.create(USER_A, {
        symbol: 'ZZZZ',
        direction: AlertDirection.ABOVE,
        targetPrice: '1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    marketData.getQuoteWithFallback.mockRejectedValueOnce(
      new HttpException('rate limited', 429),
    );
    await expect(
      service.create(USER_A, {
        symbol: 'AAPL',
        direction: AlertDirection.ABOVE,
        targetPrice: '1',
      }),
    ).rejects.toMatchObject({ status: 429 });

    expect(alerts.rows).toHaveLength(0);
  });
});

describe('AlertsService firing', () => {
  it('fires an alert only once, even when two checks race', async () => {
    const { service, alerts, notifications } = setup();
    const alert = seedAlert(alerts, USER_A);
    const price = toDecimal('205');

    const results = await Promise.all([
      service.fire(alert, price),
      service.fire(alert, price),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(notifications.rows).toHaveLength(1);
    expect(alerts.rows[0]).toMatchObject({ status: AlertStatus.TRIGGERED });

    // A later check with the stale in-memory copy fires nothing either.
    await expect(service.evaluate([alert], price)).resolves.toBe(0);
    expect(notifications.rows).toHaveLength(1);
  });

  it('applies "above" and "below" at or across the target', async () => {
    const { service, alerts, notifications } = setup();
    const above = seedAlert(alerts, USER_A);
    const below = seedAlert(alerts, USER_A, {
      direction: AlertDirection.BELOW,
      targetPrice: Types.Decimal128.fromString('150.5'),
    });

    await expect(service.evaluate([above, below], toDecimal('199.99'))).resolves.toBe(0);
    await expect(service.evaluate([above, below], toDecimal('200'))).resolves.toBe(1);
    await expect(service.evaluate([below], toDecimal('150.5'))).resolves.toBe(1);

    expect(notifications.rows.map((n) => n.message)).toEqual([
      'AAPL is at $200.00, at or above your target of $200.00.',
      'AAPL is at $150.50, at or below your target of $150.50.',
    ]);
  });

  it('reports a failed notification write as not fired instead of throwing', async () => {
    const { service, alerts, notifications } = setup();
    const alert = seedAlert(alerts, USER_A);

    notifications.create.mockRejectedValueOnce(new Error('mongo down'));

    // The fake transaction does not roll back, so assert the error surfaces
    // to evaluate(), which logs it and reports nothing fired.
    await expect(service.evaluate([alert], toDecimal('210'))).resolves.toBe(0);
  });
});

describe('AlertsService user isolation', () => {
  it('lists only the caller’s alerts', async () => {
    const { service, alerts } = setup();

    seedAlert(alerts, USER_A);
    seedAlert(alerts, USER_B, { symbol: 'MSFT' });

    const list = await service.list(USER_A, {});

    expect(list.items.map((a) => a.symbol)).toEqual(['AAPL']);
    expect(list).toMatchObject({ activeCount: 1, maxActive: 20, checkIntervalMinutes: 5 });
  });

  it('returns 404 for another user’s or a malformed id and keeps the alert', async () => {
    const { service, alerts } = setup();
    const foreign = seedAlert(alerts, USER_B);

    await expect(service.remove(USER_A, foreign._id.toString())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(USER_A, 'not-an-id')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(alerts.rows).toHaveLength(1);

    await service.remove(USER_B, foreign._id.toString());
    expect(alerts.rows).toHaveLength(0);
  });
});
