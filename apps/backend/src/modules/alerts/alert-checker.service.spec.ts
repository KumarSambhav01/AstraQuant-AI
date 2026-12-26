import { BadGatewayException, HttpException } from '@nestjs/common';
import { Types } from 'mongoose';
import type { Connection, Model } from 'mongoose';

// The real modules pull in env validation; only these pieces are needed.
jest.mock('../market-data', () => ({
  MarketDataService: class {},
  ...jest.requireActual<object>('../market-data/concurrency-limiter'),
}));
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

import { AlertCheckerService } from './alert-checker.service';
import { ALERT_CHECK, AlertDirection, AlertStatus } from './alerts.constants';
import { AlertsService } from './alerts.service';
import type { PriceAlertDocument } from './schemas/price-alert.schema';

const USER_A = new Types.ObjectId();
const USER_B = new Types.ObjectId();

function setup(prices: Record<string, number | Error>) {
  const alerts = new InMemoryModel();
  const notifications = new InMemoryModel({
    fields: ['alertId'],
    when: (row) => row.alertId !== undefined,
  });
  const marketData = {
    getQuote: jest.fn((symbol: string) => {
      const value = prices[symbol];

      return value instanceof Error
        ? Promise.reject(value)
        : Promise.resolve({ symbol, price: value });
    }),
  };
  const alertsService = new AlertsService(
    alerts as unknown as Model<PriceAlertDocument>,
    fakeConnection() as unknown as Connection,
    marketData as unknown as MarketDataService,
    new NotificationsService(
      notifications as unknown as Model<NotificationDocument>,
    ),
  );
  const checker = new AlertCheckerService(
    alerts as unknown as Model<PriceAlertDocument>,
    alertsService,
    marketData as unknown as MarketDataService,
  );

  const seed = (
    userId: Types.ObjectId,
    symbol: string,
    direction: AlertDirection,
    target: string,
    overrides: Record<string, unknown> = {},
  ) =>
    alerts.seed({
      userId,
      symbol,
      direction,
      targetPrice: Types.Decimal128.fromString(target),
      status: AlertStatus.ACTIVE,
      lastCheckedAt: null,
      ...overrides,
    });

  return { checker, alerts, notifications, marketData, seed };
}

describe('AlertCheckerService', () => {
  it('quotes each symbol once per run and notifies only each alert’s owner', async () => {
    const { checker, notifications, marketData, seed } = setup({
      AAPL: 210,
      MSFT: 400,
    });

    seed(USER_A, 'AAPL', AlertDirection.ABOVE, '200');
    seed(USER_B, 'AAPL', AlertDirection.ABOVE, '205');
    seed(USER_B, 'AAPL', AlertDirection.ABOVE, '300'); // not reached
    seed(USER_A, 'MSFT', AlertDirection.BELOW, '350'); // not reached

    const summary = await checker.runOnce();

    expect(summary).toMatchObject({ symbols: 2, quoted: 2, fired: 2, failed: [] });
    expect(marketData.getQuote).toHaveBeenCalledTimes(2);
    expect(marketData.getQuote.mock.calls.map(([s]) => s).sort()).toEqual([
      'AAPL',
      'MSFT',
    ]);
    expect(
      notifications.rows.map((n) => [String(n.userId), n.message]).sort(),
    ).toEqual(
      [
        [USER_A.toString(), 'AAPL is at $210.00, at or above your target of $200.00.'],
        [USER_B.toString(), 'AAPL is at $210.00, at or above your target of $205.00.'],
      ].sort(),
    );
  });

  it('never fires the same alert twice across runs', async () => {
    const { checker, alerts, notifications, seed } = setup({ AAPL: 210 });

    seed(USER_A, 'AAPL', AlertDirection.ABOVE, '200');

    await checker.runOnce();
    const second = await checker.runOnce();

    expect(second).toMatchObject({ symbols: 0, fired: 0 });
    expect(notifications.rows).toHaveLength(1);
    expect(alerts.rows[0]).toMatchObject({ status: AlertStatus.TRIGGERED });
  });

  it('skips only the symbol whose quote failed', async () => {
    const { checker, alerts, notifications, seed } = setup({
      AAPL: new BadGatewayException('provider down'),
      MSFT: 100,
    });

    seed(USER_A, 'AAPL', AlertDirection.ABOVE, '1');
    seed(USER_A, 'MSFT', AlertDirection.BELOW, '150');

    const summary = await checker.runOnce();

    expect(summary).toMatchObject({ quoted: 1, fired: 1, failed: ['AAPL'] });
    expect(notifications.rows.map((n) => n.symbol)).toEqual(['MSFT']);
    expect(alerts.rows.find((r) => r.symbol === 'AAPL')).toMatchObject({
      status: AlertStatus.ACTIVE,
    });
  });

  it('stops quoting for the rest of the run after a Finnhub 429', async () => {
    const { checker, marketData, seed } = setup({
      AAA: new HttpException('rate limited', 429),
      BBB: 1,
      CCC: 1,
      DDD: 1,
    });

    for (const symbol of ['AAA', 'BBB', 'CCC', 'DDD']) {
      seed(USER_A, symbol, AlertDirection.ABOVE, '5');
    }

    const summary = await checker.runOnce();

    expect(summary?.rateLimited).toBe(true);
    // AAA and BBB start together (concurrency 2); nothing new starts after the 429.
    expect(marketData.getQuote.mock.calls.length).toBeLessThanOrEqual(
      ALERT_CHECK.CONCURRENCY,
    );
  });

  it('checks the least recently checked symbols first, capped per run', async () => {
    const { checker, marketData, seed } = setup({});
    const prices: Record<string, number> = {};

    for (let i = 0; i < ALERT_CHECK.MAX_SYMBOLS_PER_RUN + 5; i += 1) {
      const symbol = `S${String(i).padStart(2, '0')}`;

      prices[symbol] = 1;
      // S00 was checked most recently; S34 never.
      seed(USER_A, symbol, AlertDirection.ABOVE, '5', {
        lastCheckedAt: i < 30 ? new Date(Date.now() - i * 1000) : null,
      });
    }

    marketData.getQuote.mockImplementation((symbol: string) =>
      Promise.resolve({ symbol, price: prices[symbol] }),
    );

    await checker.runOnce();

    const quoted = marketData.getQuote.mock.calls.map(([s]) => s);

    expect(quoted).toHaveLength(ALERT_CHECK.MAX_SYMBOLS_PER_RUN);
    expect(quoted).toEqual(expect.arrayContaining(['S30', 'S34', 'S29']));
    expect(quoted).not.toContain('S00');
  });

  it('never lets two runs overlap', async () => {
    const { checker, marketData, seed } = setup({});
    let release!: () => void;

    seed(USER_A, 'AAPL', AlertDirection.ABOVE, '200');
    marketData.getQuote.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ symbol: 'AAPL', price: 100 });
        }),
    );

    const first = checker.runOnce();

    await new Promise((r) => setImmediate(r));
    await expect(checker.runOnce()).resolves.toBeNull();

    release();
    await expect(first).resolves.toMatchObject({ quoted: 1 });
    expect(marketData.getQuote).toHaveBeenCalledTimes(1);

    // Once finished, the next tick runs normally.
    marketData.getQuote.mockResolvedValue({ symbol: 'AAPL', price: 100 });
    await expect(checker.runOnce()).resolves.not.toBeNull();
  });
});
