import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';

// The real MarketDataService pulls in env validation; the service only needs getQuote.
jest.mock('../market-data', () => ({ MarketDataService: class {} }));
jest.mock('../currency/exchange-rates.service', () => ({
  ExchangeRatesService: class {},
}));

import { TransactionType } from './portfolio.constants';
import {
  PORTFOLIO_WRITE_MAX_ATTEMPTS,
  PortfolioService,
} from './portfolio.service';

const USER_ID = new Types.ObjectId().toString();

const d128 = (value: string) => Types.Decimal128.fromString(value);

interface StoredTx {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  symbol: string;
  type: TransactionType;
  quantity: Types.Decimal128;
  price: Types.Decimal128;
  fees: Types.Decimal128;
  executedAt: Date;
  notes?: string;
  currency?: string;
  createdAt: Date;
  updatedAt: Date;
}

const tx = (
  symbol: string,
  type: TransactionType,
  quantity: string,
  price: string,
  executedAt: string,
  fees = '0',
  currency?: string,
): StoredTx => ({
  ...(currency && { currency }),
  _id: new Types.ObjectId(),
  userId: new Types.ObjectId(USER_ID),
  symbol,
  type,
  quantity: d128(quantity),
  price: d128(price),
  fees: d128(fees),
  executedAt: new Date(executedAt),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
});

/** Chainable mongoose query stub resolving to `result` on exec(). */
function query<T>(result: T) {
  const q = {
    session: jest.fn(),
    select: jest.fn(),
    sort: jest.fn(),
    skip: jest.fn(),
    limit: jest.fn(),
    lean: jest.fn(),
    exec: jest.fn().mockResolvedValue(result),
  };

  q.session.mockReturnValue(q);
  q.select.mockReturnValue(q);
  q.sort.mockReturnValue(q);
  q.skip.mockReturnValue(q);
  q.limit.mockReturnValue(q);
  q.lean.mockReturnValue(q);

  return q;
}

function setup() {
  const session = {
    withTransaction: jest.fn(async (fn: () => Promise<void>) => fn()),
    endSession: jest.fn().mockResolvedValue(undefined),
  };

  const transactionModel = {
    find: jest.fn(),
    // Default: the user has never traded the symbol.
    findOne: jest.fn(() => query<unknown>(null)),
    exists: jest.fn(() => query(null)),
    create: jest.fn(async (docs: Record<string, unknown>[]) =>
      docs.map((doc) => ({
        toObject: () => ({
          ...doc,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      })),
    ),
    deleteOne: jest.fn(() => query({ deletedCount: 1 })),
    countDocuments: jest.fn(),
  };

  const stateModel = {
    updateOne: jest.fn(() => query({ acknowledged: true })),
  };

  const connection = {
    startSession: jest.fn().mockResolvedValue(session),
  };

  const marketData = {
    getQuote: jest.fn(
      async (
        symbol: string,
      ): Promise<{ symbol: string; price: number; currency?: string }> => ({
        symbol,
        price: 100,
        currency: symbol.endsWith('.NS') ? 'INR' : 'USD',
      }),
    ),
    // The real getLatestQuote wraps getQuote with a stale fallback.
    getLatestQuote: jest.fn(
      (
        symbol: string,
      ): Promise<{ symbol: string; price: number; currency?: string; stale?: boolean }> =>
        marketData.getQuote(symbol),
    ),
  };

  const exchangeRates = {
    getRatesOrNull: jest.fn(async () => ({
      base: 'USD',
      rates: { USD: '1', INR: '80', EUR: '0.9' },
      updatedAt: '2026-12-26T00:00:00.000Z',
      nextUpdateAt: '2026-12-27T00:00:00.000Z',
      stale: false,
    })),
  };

  const service = new PortfolioService(
    transactionModel as never,
    stateModel as never,
    connection as never,
    marketData as never,
    exchangeRates as never,
  );

  return {
    service,
    session,
    transactionModel,
    stateModel,
    connection,
    marketData,
    exchangeRates,
  };
}

const buyDto = (overrides: Record<string, unknown> = {}) => ({
  symbol: 'AAPL',
  type: TransactionType.BUY,
  quantity: '10',
  price: '100',
  ...overrides,
});

describe('PortfolioService', () => {
  describe('createTransaction', () => {
    it('rejects a future executedAt with 400 before touching the database', async () => {
      const { service, connection, marketData } = setup();
      const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();

      await expect(
        service.createTransaction(USER_ID, buyDto({ executedAt: future })),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(marketData.getQuote).not.toHaveBeenCalled();
      expect(connection.startSession).not.toHaveBeenCalled();
    });

    it('checks a new symbol with MarketDataService and rejects unknown ones with 400', async () => {
      const { service, marketData, transactionModel } = setup();
      marketData.getQuote.mockRejectedValueOnce(new NotFoundException());

      await expect(
        service.createTransaction(USER_ID, buyDto({ symbol: 'zzzz' })),
      ).rejects.toThrow('Unknown stock symbol: ZZZZ');

      expect(marketData.getQuote).toHaveBeenCalledWith('ZZZZ');
      expect(transactionModel.create).not.toHaveBeenCalled();
    });

    it('propagates provider outages instead of calling the symbol unknown', async () => {
      const { service, marketData } = setup();
      marketData.getQuote.mockRejectedValueOnce(new BadGatewayException());

      await expect(
        service.createTransaction(USER_ID, buyDto()),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('skips the quote check for a symbol the user already trades', async () => {
      const { service, marketData, transactionModel } = setup();
      // An old record without a currency field counts as USD.
      transactionModel.findOne.mockReturnValueOnce(query({}));

      const result = await service.createTransaction(USER_ID, buyDto());

      expect(transactionModel.findOne).toHaveBeenCalledWith({
        userId: new Types.ObjectId(USER_ID),
        symbol: 'AAPL',
      });
      expect(marketData.getQuote).not.toHaveBeenCalled();
      expect(result.currency).toBe('USD');
    });

    it("saves a new Indian stock's transaction in its quote currency (INR)", async () => {
      const { service, transactionModel } = setup();

      const result = await service.createTransaction(
        USER_ID,
        buyDto({ symbol: 'reliance.ns', price: '2900' }),
      );

      expect(transactionModel.create).toHaveBeenCalledWith(
        [expect.objectContaining({ symbol: 'RELIANCE.NS', currency: 'INR' })],
        expect.anything(),
      );
      expect(result).toMatchObject({ currency: 'INR', netAmount: '29000.00' });
    });

    it('bumps the user version and inserts in the same transaction, returning decimal strings', async () => {
      const { service, session, stateModel, transactionModel } = setup();

      const result = await service.createTransaction(
        USER_ID,
        buyDto({ quantity: '3', price: '10.5', fees: '1.25' }),
      );

      expect(session.withTransaction).toHaveBeenCalledTimes(1);
      expect(stateModel.updateOne).toHaveBeenCalledWith(
        { userId: new Types.ObjectId(USER_ID) },
        { $inc: { version: 1 } },
        { upsert: true, session },
      );
      expect(transactionModel.create).toHaveBeenCalledWith(
        [expect.objectContaining({ userId: new Types.ObjectId(USER_ID) })],
        { session },
      );
      expect(session.endSession).toHaveBeenCalled();
      expect(result).toMatchObject({
        symbol: 'AAPL',
        type: TransactionType.BUY,
        quantity: '3',
        price: '10.5',
        fees: '1.25',
        grossAmount: '31.50',
        netAmount: '32.75',
      });
    });

    it('replays the full symbol history and rejects a SELL that oversells at its date with 400', async () => {
      const { service, transactionModel } = setup();
      transactionModel.findOne.mockReturnValueOnce(query({ currency: 'USD' }));
      // 10 bought on Mar 1; selling 5 on Feb 1 is an oversell even though 10 are held today.
      transactionModel.find.mockReturnValue(
        query([tx('AAPL', TransactionType.BUY, '10', '100', '2026-03-01T00:00:00Z')]),
      );

      await expect(
        service.createTransaction(
          USER_ID,
          buyDto({
            type: TransactionType.SELL,
            quantity: '5',
            executedAt: '2026-02-01T00:00:00.000Z',
          }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(transactionModel.find).toHaveBeenCalledWith({
        userId: new Types.ObjectId(USER_ID),
        symbol: 'AAPL',
      });
      expect(transactionModel.create).not.toHaveBeenCalled();
    });

    it('rejects a backdated SELL that would break a later SELL', async () => {
      const { service, transactionModel } = setup();
      transactionModel.findOne.mockReturnValueOnce(query({ currency: 'USD' }));
      transactionModel.find.mockReturnValue(
        query([
          tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z'),
          tx('AAPL', TransactionType.SELL, '8', '110', '2026-03-01T00:00:00Z'),
        ]),
      );

      await expect(
        service.createTransaction(
          USER_ID,
          buyDto({
            type: TransactionType.SELL,
            quantity: '5',
            executedAt: '2026-02-01T00:00:00.000Z',
          }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('saves a SELL that the history covers', async () => {
      const { service, transactionModel } = setup();
      transactionModel.findOne.mockReturnValueOnce(query({ currency: 'USD' }));
      transactionModel.find.mockReturnValue(
        query([tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z')]),
      );

      const result = await service.createTransaction(
        USER_ID,
        buyDto({
          type: TransactionType.SELL,
          quantity: '10',
          price: '120',
          fees: '2',
          executedAt: '2026-02-01T00:00:00.000Z',
        }),
      );

      expect(transactionModel.create).toHaveBeenCalledTimes(1);
      expect(result.netAmount).toBe('1198.00');
    });

    it('retries the transaction when a first write races on the state upsert', async () => {
      const { service, session, connection } = setup();
      session.withTransaction.mockRejectedValueOnce(
        Object.assign(new Error('E11000 duplicate key'), { code: 11000 }),
      );

      await service.createTransaction(USER_ID, buyDto());

      expect(connection.startSession).toHaveBeenCalledTimes(2);
      expect(session.endSession).toHaveBeenCalledTimes(2);
    });

    it('retries transient transaction errors and gives up with 409', async () => {
      const { service, session, connection } = setup();
      const transient = Object.assign(new Error('WriteConflict'), {
        hasErrorLabel: (label: string) => label === 'TransientTransactionError',
      });
      session.withTransaction.mockRejectedValue(transient);

      await expect(
        service.createTransaction(USER_ID, buyDto()),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(connection.startSession).toHaveBeenCalledTimes(
        PORTFOLIO_WRITE_MAX_ATTEMPTS,
      );
    });
  });

  describe('deleteTransaction', () => {
    it('returns 404 for a malformed id without opening a transaction', async () => {
      const { service, connection } = setup();

      await expect(
        service.deleteTransaction(USER_ID, 'not-an-id'),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(connection.startSession).not.toHaveBeenCalled();
    });

    it('returns 404 for another user’s transaction (query is scoped by user)', async () => {
      const { service, transactionModel } = setup();
      const id = new Types.ObjectId().toString();
      transactionModel.findOne.mockReturnValue(query(null));

      await expect(
        service.deleteTransaction(USER_ID, id),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(transactionModel.findOne).toHaveBeenCalledWith({
        _id: new Types.ObjectId(id),
        userId: new Types.ObjectId(USER_ID),
      });
      expect(transactionModel.deleteOne).not.toHaveBeenCalled();
    });

    it('returns 409 when deleting a BUY would break a later SELL', async () => {
      const { service, transactionModel } = setup();
      const buy = tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z');
      const sell = tx('AAPL', TransactionType.SELL, '5', '110', '2026-02-01T00:00:00Z');
      transactionModel.findOne.mockReturnValue(query(buy));
      transactionModel.find.mockReturnValue(query([buy, sell]));

      await expect(
        service.deleteTransaction(USER_ID, buy._id.toString()),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(transactionModel.deleteOne).not.toHaveBeenCalled();
    });

    it('deletes a BUY when the remaining history still covers every SELL', async () => {
      const { service, transactionModel, stateModel, session } = setup();
      const first = tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z');
      const second = tx('AAPL', TransactionType.BUY, '5', '100', '2026-01-15T00:00:00Z');
      const sell = tx('AAPL', TransactionType.SELL, '8', '110', '2026-02-01T00:00:00Z');
      transactionModel.findOne.mockReturnValue(query(second));
      transactionModel.find.mockReturnValue(query([first, second, sell]));

      await service.deleteTransaction(USER_ID, second._id.toString());

      expect(stateModel.updateOne).toHaveBeenCalledTimes(1);
      expect(transactionModel.deleteOne).toHaveBeenCalledWith(
        { _id: second._id, userId: new Types.ObjectId(USER_ID) },
        { session },
      );
    });

    it('deletes a SELL without replaying', async () => {
      const { service, transactionModel } = setup();
      const sell = tx('AAPL', TransactionType.SELL, '5', '110', '2026-02-01T00:00:00Z');
      transactionModel.findOne.mockReturnValue(query(sell));

      await service.deleteTransaction(USER_ID, sell._id.toString());

      expect(transactionModel.find).not.toHaveBeenCalled();
      expect(transactionModel.deleteOne).toHaveBeenCalledTimes(1);
    });
  });

  describe('getTransaction', () => {
    it('returns 404 for a malformed or foreign id', async () => {
      const { service, transactionModel } = setup();
      transactionModel.findOne.mockReturnValue(query(null));

      await expect(service.getTransaction(USER_ID, '123')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(
        service.getTransaction(USER_ID, new Types.ObjectId().toString()),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(transactionModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ userId: new Types.ObjectId(USER_ID) }),
      );
    });
  });

  describe('listTransactions', () => {
    it('filters by user, symbol, type and dates, newest first, with pagination info', async () => {
      const { service, transactionModel } = setup();
      const listQuery = query([
        tx('AAPL', TransactionType.SELL, '1', '110', '2026-02-01T00:00:00Z'),
      ]);
      transactionModel.find.mockReturnValue(listQuery);
      transactionModel.countDocuments.mockReturnValue(query(21));

      const result = await service.listTransactions(USER_ID, {
        page: 2,
        limit: 10,
        symbol: 'aapl',
        type: TransactionType.SELL,
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-12-01T00:00:00.000Z',
      });

      const expectedFilter = {
        userId: new Types.ObjectId(USER_ID),
        symbol: 'AAPL',
        type: TransactionType.SELL,
        executedAt: {
          $gte: new Date('2026-01-01T00:00:00.000Z'),
          $lte: new Date('2026-12-01T00:00:00.000Z'),
        },
      };
      expect(transactionModel.find).toHaveBeenCalledWith(expectedFilter);
      expect(transactionModel.countDocuments).toHaveBeenCalledWith(expectedFilter);
      expect(listQuery.sort).toHaveBeenCalledWith({ executedAt: -1, _id: -1 });
      expect(listQuery.skip).toHaveBeenCalledWith(10);
      expect(listQuery.limit).toHaveBeenCalledWith(10);
      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 21,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
      expect(result.items[0]).toMatchObject({ symbol: 'AAPL', quantity: '1' });
    });

    it('rejects from after to with 400', async () => {
      const { service } = setup();

      await expect(
        service.listTransactions(USER_ID, {
          page: 1,
          limit: 20,
          from: '2026-06-01T00:00:00.000Z',
          to: '2026-01-01T00:00:00.000Z',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('getSummary / getHoldings', () => {
    it('returns zeros for an empty portfolio', async () => {
      const { service, transactionModel, marketData } = setup();
      transactionModel.find.mockReturnValue(query([]));

      const summary = await service.getSummary(USER_ID);

      expect(summary.totals).toEqual({
        investedAmount: '0.00',
        currentValue: '0.00',
        unrealizedPnl: '0.00',
        realizedPnl: '0.00',
        totalPnl: '0.00',
        capitalDeployed: '0.00',
        totalReturnPercent: '0.00',
      });
      expect(summary.holdings).toEqual([]);
      expect(summary.pricesComplete).toBe(true);
      expect(typeof summary.asOf).toBe('string');
      expect(marketData.getQuote).not.toHaveBeenCalled();
    });

    it('values a holding at the last saved quote when the provider fails, and lists it as stale', async () => {
      const { service, transactionModel, marketData } = setup();
      transactionModel.find.mockReturnValue(
        query([tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z')]),
      );
      marketData.getLatestQuote.mockResolvedValueOnce({
        symbol: 'AAPL',
        price: 110,
        stale: true,
      });

      const summary = await service.getSummary(USER_ID);

      expect(summary.pricesComplete).toBe(true);
      expect(summary.stalePriceSymbols).toEqual(['AAPL']);
      expect(summary.holdings[0]).toMatchObject({ price: '110.00', marketValue: '1100.00' });
    });

    it('fetches each open symbol once and degrades a failed quote to price null', async () => {
      const { service, transactionModel, marketData } = setup();
      transactionModel.find.mockReturnValue(
        query([
          tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z', '1'),
          tx('AAPL', TransactionType.BUY, '10', '110', '2026-01-02T00:00:00Z', '1'),
          tx('MSFT', TransactionType.BUY, '5', '200', '2026-01-03T00:00:00Z'),
          tx('TSLA', TransactionType.BUY, '2', '50', '2026-01-04T00:00:00Z'),
          tx('TSLA', TransactionType.SELL, '2', '60', '2026-01-05T00:00:00Z'),
        ]),
      );
      marketData.getQuote.mockImplementation(async (symbol: string) => {
        if (symbol === 'MSFT') {
          throw new BadGatewayException('provider down');
        }

        return { symbol, price: 120 };
      });

      const summary = await service.getSummary(USER_ID);

      // Closed TSLA is not quoted; AAPL quoted once despite two transactions.
      expect(marketData.getQuote).toHaveBeenCalledTimes(2);
      expect(marketData.getQuote).toHaveBeenCalledWith('AAPL');
      expect(marketData.getQuote).toHaveBeenCalledWith('MSFT');
      expect(transactionModel.find).toHaveBeenCalledWith({
        userId: new Types.ObjectId(USER_ID),
      });

      expect(summary.pricesComplete).toBe(false);
      expect(summary.unpricedSymbols).toEqual(['MSFT']);
      expect(summary.totals).toEqual({
        investedAmount: '3102.00', // 2102 AAPL + 1000 MSFT
        currentValue: '2400.00',
        unrealizedPnl: '298.00',
        realizedPnl: '20.00', // TSLA
        totalPnl: '318.00',
        capitalDeployed: '3202.00',
        totalReturnPercent: '9.93',
      });

      const [aapl, msft] = summary.holdings;
      expect(aapl).toMatchObject({
        symbol: 'AAPL',
        quantity: '20',
        averageCost: '105.10',
        price: '120.00',
        marketValue: '2400.00',
        allocationPercent: '100.00',
      });
      expect(msft).toMatchObject({
        symbol: 'MSFT',
        price: null,
        marketValue: null,
        unrealizedPnl: null,
        allocationPercent: null,
      });
    });

    it('holdings endpoint returns the same valued positions with asOf', async () => {
      const { service, transactionModel } = setup();
      transactionModel.find.mockReturnValue(
        query([tx('AAPL', TransactionType.BUY, '1', '100', '2026-01-01T00:00:00Z')]),
      );

      const result = await service.getHoldings(USER_ID);

      expect(result.holdings).toHaveLength(1);
      expect(result.holdings[0].unrealizedPnl).toBe('0.00');
      expect(result.pricesComplete).toBe(true);
      expect(result.asOf).toEqual(expect.any(String));
      expect(result.currencyNote).toBeNull();
      expect(result.exchangeRates).toBeNull();
    });

    it('converts a mixed USD + INR portfolio to USD before adding anything up', async () => {
      const { service, transactionModel, marketData, exchangeRates } = setup();
      transactionModel.find.mockReturnValue(
        query([
          // 10 AAPL bought at $100, now $120 → cost $1,000, value $1,200.
          tx('AAPL', TransactionType.BUY, '10', '100', '2026-01-01T00:00:00Z'),
          // 10 TCS bought at ₹2,000, now ₹2,400 → cost ₹20,000, value ₹24,000.
          tx('TCS.NS', TransactionType.BUY, '10', '2000', '2026-01-02T00:00:00Z', '0', 'INR'),
        ]),
      );
      marketData.getQuote.mockImplementation(async (symbol: string) =>
        symbol === 'TCS.NS'
          ? { symbol, price: 2400, currency: 'INR' }
          : { symbol, price: 120, currency: 'USD' },
      );

      const summary = await service.getSummary(USER_ID);

      // ₹20,000 / 80 = $250 cost, ₹24,000 / 80 = $300 value; never 21,000 + 25,200.
      expect(summary.currency).toBe('USD');
      expect(summary.totals).toMatchObject({
        investedAmount: '1250.00',
        currentValue: '1500.00',
        unrealizedPnl: '250.00',
        totalPnl: '250.00',
        capitalDeployed: '1250.00',
        totalReturnPercent: '20.00',
      });

      const tcs = summary.holdings.find((h) => h.symbol === 'TCS.NS');
      const aapl = summary.holdings.find((h) => h.symbol === 'AAPL');

      expect(tcs).toMatchObject({
        currency: 'INR',
        averageCost: '2000.00',
        marketValue: '24000.00',
        unrealizedPnl: '4000.00',
        usdRate: '80',
        costBasisUsd: '250.00',
        marketValueUsd: '300.00',
        unrealizedPnlUsd: '50.00',
        allocationPercent: '20.00',
      });
      expect(aapl).toMatchObject({
        currency: 'USD',
        marketValueUsd: '1200.00',
        allocationPercent: '80.00',
      });
      expect(summary.exchangeRates).toMatchObject({
        base: 'USD',
        rates: { INR: '80' },
      });
      expect(summary.currencyNote).toMatch(/currency gains/i);
      expect(summary.unconvertedSymbols).toEqual([]);
      expect(exchangeRates.getRatesOrNull).toHaveBeenCalledTimes(1);
    });

    it('leaves INR holdings out of USD totals when no exchange rate is available', async () => {
      const { service, transactionModel, marketData, exchangeRates } = setup();
      exchangeRates.getRatesOrNull.mockResolvedValueOnce(null as never);
      transactionModel.find.mockReturnValue(
        query([
          tx('AAPL', TransactionType.BUY, '1', '100', '2026-01-01T00:00:00Z'),
          tx('TCS.NS', TransactionType.BUY, '1', '2000', '2026-01-02T00:00:00Z', '0', 'INR'),
        ]),
      );
      marketData.getQuote.mockImplementation(async (symbol: string) =>
        symbol === 'TCS.NS'
          ? { symbol, price: 2400, currency: 'INR' }
          : { symbol, price: 100, currency: 'USD' },
      );

      const summary = await service.getSummary(USER_ID);

      expect(summary.unconvertedSymbols).toEqual(['TCS.NS']);
      expect(summary.totals.currentValue).toBe('100.00');
      expect(summary.holdings.find((h) => h.symbol === 'TCS.NS')).toMatchObject({
        marketValue: '2400.00',
        marketValueUsd: null,
        allocationPercent: null,
      });
    });

    it('does not ask for exchange rates when every holding is USD', async () => {
      const { service, transactionModel, exchangeRates } = setup();
      transactionModel.find.mockReturnValue(
        query([tx('AAPL', TransactionType.BUY, '1', '100', '2026-01-01T00:00:00Z')]),
      );

      await service.getSummary(USER_ID);

      expect(exchangeRates.getRatesOrNull).not.toHaveBeenCalled();
    });
  });
});
