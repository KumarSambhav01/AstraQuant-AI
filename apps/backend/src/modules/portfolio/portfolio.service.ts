import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Decimal } from 'decimal.js';
import { ClientSession, Connection, Model, Types } from 'mongoose';

import { MarketDataService } from '../market-data';

import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsQueryDto } from './dto/list-transactions-query.dto';
import {
  HoldingValuation,
  InsufficientHoldingsError,
  LedgerTransaction,
  PortfolioValuation,
  replayTransactions,
  valuePortfolio,
} from './portfolio-calculator';
import { formatDecimal, toDecimal } from './portfolio-decimal';
import {
  PORTFOLIO_CURRENCY,
  PORTFOLIO_PRECISION,
  TransactionType,
} from './portfolio.constants';
import {
  HoldingResponse,
  HoldingsResponse,
  PaginatedTransactionsResponse,
  PortfolioSummaryResponse,
  TransactionResponse,
} from './dto/portfolio-response.dto';
import {
  PortfolioState,
  PortfolioStateDocument,
} from './schemas/portfolio-state.schema';
import {
  PortfolioTransaction,
  PortfolioTransactionDocument,
} from './schemas/portfolio-transaction.schema';

/** Attempts for a write whose transaction hit a conflict (incl. a user's first write race). */
export const PORTFOLIO_WRITE_MAX_ATTEMPTS = 5;

interface StoredTransaction {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  symbol: string;
  type: TransactionType;
  quantity: Types.Decimal128;
  price: Types.Decimal128;
  fees: Types.Decimal128;
  executedAt: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const money = (value: Decimal): string =>
  formatDecimal(value, PORTFOLIO_PRECISION.MONEY_OUTPUT_DECIMALS);

const percent = (value: Decimal | null): string | null =>
  value === null
    ? null
    : formatDecimal(value, PORTFOLIO_PRECISION.PERCENT_OUTPUT_DECIMALS);

/** Exact value without exponent notation, e.g. "10", "0.00000001". */
const exact = (value: Decimal | Types.Decimal128 | string): string =>
  toDecimal(value.toString()).toFixed();

/** Per-share prices: up to 6 decimals, but at least 2 ("187.25", "0.0012"). */
const unitPrice = (value: Decimal): string => {
  const rounded = toDecimal(
    formatDecimal(value, PORTFOLIO_PRECISION.PRICE_DECIMALS),
  );

  return rounded.decimalPlaces() < PORTFOLIO_PRECISION.MONEY_OUTPUT_DECIMALS
    ? money(rounded)
    : rounded.toFixed();
};

function isRetryableWriteError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as {
    code?: unknown;
    hasErrorLabel?: (label: string) => boolean;
    errorLabels?: unknown;
  };

  // 11000: two first writes for the same user both upserted the state doc.
  // 112: WriteConflict on the state doc.
  if (candidate.code === 11000 || candidate.code === 112) {
    return true;
  }

  if (typeof candidate.hasErrorLabel === 'function') {
    return candidate.hasErrorLabel('TransientTransactionError');
  }

  return (
    Array.isArray(candidate.errorLabels) &&
    candidate.errorLabels.includes('TransientTransactionError')
  );
}

@Injectable()
export class PortfolioService {
  private readonly logger = new Logger(PortfolioService.name);

  constructor(
    @InjectModel(PortfolioTransaction.name)
    private readonly transactionModel: Model<PortfolioTransactionDocument>,
    @InjectModel(PortfolioState.name)
    private readonly stateModel: Model<PortfolioStateDocument>,
    @InjectConnection()
    private readonly connection: Connection,
    private readonly marketDataService: MarketDataService,
  ) {}

  // ---------------------------------------------------------------- writes

  async createTransaction(
    userId: string,
    dto: CreateTransactionDto,
  ): Promise<TransactionResponse> {
    const ownerId = new Types.ObjectId(userId);
    const symbol = dto.symbol.trim().toUpperCase();
    const executedAt = dto.executedAt ? new Date(dto.executedAt) : new Date();

    if (Number.isNaN(executedAt.getTime())) {
      throw new BadRequestException('executedAt must be a valid date');
    }

    if (executedAt.getTime() > Date.now()) {
      throw new BadRequestException('executedAt cannot be in the future');
    }

    await this.assertKnownSymbol(ownerId, symbol);

    const fees = dto.fees ?? '0';
    const notes = dto.notes?.trim() || undefined;

    const created = await this.runWrite(async (session) => {
      await this.bumpVersion(ownerId, session);

      const _id = new Types.ObjectId();

      if (dto.type === TransactionType.SELL) {
        const history = await this.loadLedger(ownerId, session, symbol);

        this.assertReplayable(
          [
            ...history,
            {
              id: _id.toString(),
              symbol,
              type: dto.type,
              quantity: dto.quantity,
              price: dto.price,
              fees,
              executedAt,
            },
          ],
          (error) => new BadRequestException(error.message),
        );
      }

      const [doc] = await this.transactionModel.create(
        [
          {
            _id,
            userId: ownerId,
            symbol,
            type: dto.type,
            quantity: Types.Decimal128.fromString(dto.quantity),
            price: Types.Decimal128.fromString(dto.price),
            fees: Types.Decimal128.fromString(fees),
            executedAt,
            notes,
          },
        ],
        { session },
      );

      return doc;
    });

    return this.toTransactionResponse(created.toObject());
  }

  async deleteTransaction(userId: string, id: string): Promise<void> {
    const ownerId = new Types.ObjectId(userId);
    const transactionId = this.parseId(id);

    await this.runWrite(async (session) => {
      await this.bumpVersion(ownerId, session);

      const existing = await this.transactionModel
        .findOne({ _id: transactionId, userId: ownerId })
        .session(session)
        .lean<StoredTransaction>()
        .exec();

      if (!existing) {
        throw new NotFoundException('Transaction not found');
      }

      if (existing.type === TransactionType.BUY) {
        const history = await this.loadLedger(
          ownerId,
          session,
          existing.symbol,
        );

        this.assertReplayable(
          history.filter((tx) => tx.id !== transactionId.toString()),
          (error) =>
            new ConflictException(
              `Deleting this BUY would leave the SELL of ${error.requested} ${error.symbol} on ${error.executedAt.toISOString()} with only ${error.available} shares held. Delete that SELL first.`,
            ),
        );
      }

      await this.transactionModel
        .deleteOne({ _id: transactionId, userId: ownerId }, { session })
        .exec();
    });
  }

  // ----------------------------------------------------------------- reads

  async getTransaction(
    userId: string,
    id: string,
  ): Promise<TransactionResponse> {
    const transactionId = this.parseId(id);

    const transaction = await this.transactionModel
      .findOne({ _id: transactionId, userId: new Types.ObjectId(userId) })
      .lean<StoredTransaction>()
      .exec();

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return this.toTransactionResponse(transaction);
  }

  async listTransactions(
    userId: string,
    query: ListTransactionsQueryDto,
  ): Promise<PaginatedTransactionsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
    };

    if (query.symbol) {
      filter.symbol = query.symbol.trim().toUpperCase();
    }

    if (query.type) {
      filter.type = query.type;
    }

    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;

    if (from && to && from.getTime() > to.getTime()) {
      throw new BadRequestException('from must be on or before to');
    }

    if (from || to) {
      filter.executedAt = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lte: to } : {}),
      };
    }

    const [items, total] = await Promise.all([
      this.transactionModel
        .find(filter)
        .sort({ executedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<StoredTransaction[]>()
        .exec(),
      this.transactionModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      items: items.map((tx) => this.toTransactionResponse(tx)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getSummary(userId: string): Promise<PortfolioSummaryResponse> {
    const valuation = await this.valuate(userId);
    const { totals } = valuation;

    return {
      currency: PORTFOLIO_CURRENCY,
      totals: {
        investedAmount: money(totals.investedAmount),
        currentValue: money(totals.currentValue),
        unrealizedPnl: money(totals.unrealizedPnl),
        realizedPnl: money(totals.realizedPnl),
        totalPnl: money(totals.totalPnl),
        capitalDeployed: money(totals.capitalDeployed),
        // Empty portfolio: 0 % rather than null.
        totalReturnPercent:
          percent(totals.totalReturnPercent) ??
          formatDecimal(
            toDecimal(0),
            PORTFOLIO_PRECISION.PERCENT_OUTPUT_DECIMALS,
          ),
      },
      holdingsCount: valuation.holdings.length,
      holdings: valuation.holdings.map((h) => this.toHoldingResponse(h)),
      pricesComplete: valuation.pricesComplete,
      unpricedSymbols: valuation.unpricedSymbols,
      stalePriceSymbols: valuation.stalePriceSymbols,
      asOf: new Date().toISOString(),
    };
  }

  async getHoldings(userId: string): Promise<HoldingsResponse> {
    const valuation = await this.valuate(userId);

    return {
      currency: PORTFOLIO_CURRENCY,
      holdings: valuation.holdings.map((h) => this.toHoldingResponse(h)),
      pricesComplete: valuation.pricesComplete,
      unpricedSymbols: valuation.unpricedSymbols,
      stalePriceSymbols: valuation.stalePriceSymbols,
      asOf: new Date().toISOString(),
    };
  }

  /** Symbols with an open position, without pricing them. */
  async getOpenSymbols(userId: string): Promise<string[]> {
    const ledger = await this.loadLedger(new Types.ObjectId(userId));

    return [...replayTransactions(ledger).values()]
      .filter((p) => p.quantity.greaterThan(0))
      .map((p) => p.symbol);
  }

  // --------------------------------------------------------------- helpers

  private async valuate(
    userId: string,
  ): Promise<PortfolioValuation & { stalePriceSymbols: string[] }> {
    const ledger = await this.loadLedger(new Types.ObjectId(userId));
    const positions = replayTransactions(ledger);
    const openSymbols = [...positions.values()]
      .filter((p) => p.quantity.greaterThan(0))
      .map((p) => p.symbol);

    const { prices, stale } = await this.fetchPrices(openSymbols);

    return {
      ...valuePortfolio(positions.values(), prices),
      stalePriceSymbols: stale,
    };
  }

  /**
   * One quote per symbol, in parallel. When Finnhub fails the last saved
   * quote is used and the symbol is listed in `stale`; no quote at all = null.
   */
  private async fetchPrices(
    symbols: readonly string[],
  ): Promise<{ prices: Map<string, string | null>; stale: string[] }> {
    const unique = [...new Set(symbols)];
    const stale: string[] = [];

    const entries = await Promise.all(
      unique.map(async (symbol): Promise<[string, string | null]> => {
        try {
          const quote = await this.marketDataService.getLatestQuote(symbol);

          if (!Number.isFinite(quote.price) || quote.price <= 0) {
            return [symbol, null];
          }

          if (quote.stale) stale.push(symbol);

          return [symbol, String(quote.price)];
        } catch (error: unknown) {
          this.logger.warn(
            `Quote unavailable for ${symbol}: ${error instanceof Error ? error.message : String(error)}`,
          );

          return [symbol, null];
        }
      }),
    );

    return { prices: new Map(entries), stale };
  }

  /** Symbols the user already trades are trusted; new ones must have a quote. */
  private async assertKnownSymbol(
    ownerId: Types.ObjectId,
    symbol: string,
  ): Promise<void> {
    const alreadyHeld = await this.transactionModel
      .exists({ userId: ownerId, symbol })
      .exec();

    if (alreadyHeld) {
      return;
    }

    try {
      await this.marketDataService.getQuote(symbol);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException(`Unknown stock symbol: ${symbol}`);
      }

      throw error;
    }
  }

  private async loadLedger(
    ownerId: Types.ObjectId,
    session?: ClientSession,
    symbol?: string,
  ): Promise<LedgerTransaction[]> {
    const query = this.transactionModel.find(
      symbol ? { userId: ownerId, symbol } : { userId: ownerId },
    );

    if (session) {
      query.session(session);
    }

    const docs = await query.lean<StoredTransaction[]>().exec();

    return docs.map((doc) => ({
      id: doc._id.toString(),
      symbol: doc.symbol,
      type: doc.type,
      quantity: doc.quantity.toString(),
      price: doc.price.toString(),
      fees: doc.fees.toString(),
      executedAt: doc.executedAt,
    }));
  }

  private assertReplayable(
    transactions: LedgerTransaction[],
    toHttpError: (error: InsufficientHoldingsError) => HttpException,
  ): void {
    try {
      replayTransactions(transactions);
    } catch (error: unknown) {
      if (error instanceof InsufficientHoldingsError) {
        throw toHttpError(error);
      }

      throw error;
    }
  }

  /** Upserts the user's state doc; the first write for a user creates it. */
  private async bumpVersion(
    ownerId: Types.ObjectId,
    session: ClientSession,
  ): Promise<void> {
    await this.stateModel
      .updateOne(
        { userId: ownerId },
        { $inc: { version: 1 } },
        { upsert: true, session },
      )
      .exec();
  }

  /**
   * Runs `work` in a MongoDB transaction. Retries the whole transaction on
   * write conflicts and on the duplicate-key race of a user's first write.
   */
  private async runWrite<T>(
    work: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      const session = await this.connection.startSession();

      try {
        let result: T | undefined;

        await session.withTransaction(async () => {
          result = await work(session);
        });

        return result as T;
      } catch (error: unknown) {
        if (!isRetryableWriteError(error)) {
          throw error;
        }

        if (attempt >= PORTFOLIO_WRITE_MAX_ATTEMPTS) {
          throw new ConflictException(
            'Your portfolio was updated at the same time. Please try again.',
          );
        }

        this.logger.debug(`Retrying portfolio write (attempt ${attempt + 1})`);
      } finally {
        await session.endSession();
      }
    }
  }

  private parseId(id: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(id) || !/^[a-f0-9]{24}$/i.test(id)) {
      throw new NotFoundException('Transaction not found');
    }

    return new Types.ObjectId(id);
  }

  private toTransactionResponse(tx: StoredTransaction): TransactionResponse {
    const quantity = toDecimal(tx.quantity.toString());
    const price = toDecimal(tx.price.toString());
    const fees = toDecimal(tx.fees.toString());
    const gross = quantity.times(price);
    const net =
      tx.type === TransactionType.BUY ? gross.plus(fees) : gross.minus(fees);

    return {
      id: tx._id.toString(),
      symbol: tx.symbol,
      type: tx.type,
      quantity: exact(quantity),
      price: exact(price),
      fees: exact(fees),
      grossAmount: money(gross),
      netAmount: money(net),
      currency: PORTFOLIO_CURRENCY,
      executedAt: tx.executedAt.toISOString(),
      notes: tx.notes ?? null,
      createdAt: tx.createdAt?.toISOString() ?? null,
      updatedAt: tx.updatedAt?.toISOString() ?? null,
    };
  }

  private toHoldingResponse(holding: HoldingValuation): HoldingResponse {
    return {
      symbol: holding.symbol,
      quantity: exact(holding.quantity),
      averageCost: unitPrice(holding.averageCost),
      costBasis: money(holding.costBasis),
      price: holding.price ? unitPrice(holding.price) : null,
      marketValue: holding.marketValue ? money(holding.marketValue) : null,
      unrealizedPnl: holding.unrealizedPnl
        ? money(holding.unrealizedPnl)
        : null,
      unrealizedPnlPercent: percent(holding.unrealizedPnlPercent),
      realizedPnl: money(holding.realizedPnl),
      allocationPercent: percent(holding.allocationPercent),
    };
  }
}
