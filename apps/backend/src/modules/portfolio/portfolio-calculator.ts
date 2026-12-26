import type { Decimal } from 'decimal.js';

import { toUsd, usdRate, type UsdRates } from '../currency/currency-conversion';

import { TransactionType } from './portfolio.constants';
import { DecimalInput, toDecimal } from './portfolio-decimal';

/**
 * Pure portfolio maths: no database, no HTTP, no market data calls.
 *
 * Methodology: weighted average cost (WAC).
 * - BUY  : quantity += q; costBasis += q * price + fees.
 * - SELL : costRemoved = costBasis * q / quantity (all of it on a full exit);
 *          realizedPnl += (q * price - fees) - costRemoved;
 *          quantity -= q; costBasis -= costRemoved. Average cost is unchanged.
 * - After a full exit the position restarts from zero, so a later BUY is not
 *   blended with the old cost basis. Realised P/L for the symbol is kept.
 *
 * Currencies: each symbol is replayed in its own currency (a symbol never
 * mixes currencies). valuePortfolio converts every position to USD at the
 * current rate before anything is added up, so INR is never added to USD.
 * Cost and value use the same current rate: currency gains are not included.
 *
 * Ordering: transactions are replayed by executedAt, then by id. Mongo
 * ObjectIds of equal length sort in creation order, so trades with the same
 * timestamp are applied in the order they were recorded.
 */

export interface LedgerTransaction {
  id: string;
  symbol: string;
  type: TransactionType;
  quantity: string;
  price: string;
  fees: string;
  executedAt: Date;
  /** ISO 4217 code of price and fees; records saved before currencies are USD. */
  currency?: string;
}

export interface Position {
  symbol: string;
  /** Currency of every amount in this position. */
  currency: string;
  quantity: Decimal;
  /** Remaining cost of the open quantity, fees included. */
  costBasis: Decimal;
  /** Lifetime realised P/L for this symbol, across exits and re-entries. */
  realizedPnl: Decimal;
  /** Lifetime BUY cost including fees, used as the total-return denominator. */
  capitalDeployed: Decimal;
  feesPaid: Decimal;
  transactionCount: number;
}

export class InsufficientHoldingsError extends Error {
  constructor(
    readonly transactionId: string,
    readonly symbol: string,
    readonly executedAt: Date,
    readonly requested: string,
    readonly available: string,
  ) {
    super(
      `Cannot sell ${requested} ${symbol} on ${executedAt.toISOString()}: only ${available} held at that time`,
    );
    this.name = 'InsufficientHoldingsError';
  }
}

export function compareTransactions(
  a: Pick<LedgerTransaction, 'id' | 'executedAt'>,
  b: Pick<LedgerTransaction, 'id' | 'executedAt'>,
): number {
  const byTime = a.executedAt.getTime() - b.executedAt.getTime();

  if (byTime !== 0) {
    return byTime;
  }

  if (a.id.length !== b.id.length) {
    return a.id.length - b.id.length;
  }

  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

const emptyPosition = (symbol: string, currency: string): Position => ({
  symbol,
  currency,
  quantity: toDecimal(0),
  costBasis: toDecimal(0),
  realizedPnl: toDecimal(0),
  capitalDeployed: toDecimal(0),
  feesPaid: toDecimal(0),
  transactionCount: 0,
});

export function averageCost(position: Position): Decimal {
  return position.quantity.isZero()
    ? toDecimal(0)
    : position.costBasis.div(position.quantity);
}

/**
 * Replays transactions in time order and returns one position per symbol
 * (closed positions included, with quantity 0).
 * Throws InsufficientHoldingsError if any SELL exceeds what was held at
 * its executedAt. Used both for reads and to validate a create/delete
 * before it is saved.
 */
export function replayTransactions(
  transactions: readonly LedgerTransaction[],
): Map<string, Position> {
  const positions = new Map<string, Position>();
  const ordered = [...transactions].sort(compareTransactions);

  for (const tx of ordered) {
    let position = positions.get(tx.symbol);

    if (!position) {
      position = emptyPosition(tx.symbol, tx.currency ?? 'USD');
      positions.set(tx.symbol, position);
    }

    const quantity = toDecimal(tx.quantity);
    const price = toDecimal(tx.price);
    const fees = toDecimal(tx.fees);

    position.transactionCount += 1;
    position.feesPaid = position.feesPaid.plus(fees);

    if (tx.type === TransactionType.BUY) {
      const cost = quantity.times(price).plus(fees);

      position.quantity = position.quantity.plus(quantity);
      position.costBasis = position.costBasis.plus(cost);
      position.capitalDeployed = position.capitalDeployed.plus(cost);
      continue;
    }

    if (quantity.greaterThan(position.quantity)) {
      throw new InsufficientHoldingsError(
        tx.id,
        tx.symbol,
        tx.executedAt,
        quantity.toString(),
        position.quantity.toString(),
      );
    }

    // On a full exit remove the exact remaining cost so no rounding residue is left.
    const costRemoved = quantity.equals(position.quantity)
      ? position.costBasis
      : position.costBasis.times(quantity).div(position.quantity);

    const proceeds = quantity.times(price).minus(fees);

    position.realizedPnl = position.realizedPnl.plus(
      proceeds.minus(costRemoved),
    );
    position.quantity = position.quantity.minus(quantity);
    position.costBasis = position.costBasis.minus(costRemoved);
  }

  return positions;
}

/** Native amounts are in `currency`; *Usd amounts at the current rate. */
export interface HoldingValuation {
  symbol: string;
  currency: string;
  quantity: Decimal;
  averageCost: Decimal;
  costBasis: Decimal;
  realizedPnl: Decimal;
  /** null when no live price could be obtained for this symbol. */
  price: Decimal | null;
  marketValue: Decimal | null;
  unrealizedPnl: Decimal | null;
  unrealizedPnlPercent: Decimal | null;
  /** Units of `currency` per 1 USD; null when no rate is known. */
  usdRate: Decimal | null;
  costBasisUsd: Decimal | null;
  marketValueUsd: Decimal | null;
  unrealizedPnlUsd: Decimal | null;
  realizedPnlUsd: Decimal | null;
  /** Share of the priced portfolio value (in USD), in percent. */
  allocationPercent: Decimal | null;
}

/** All totals are USD. */
export interface PortfolioTotals {
  /** Cost basis of all open positions. */
  investedAmount: Decimal;
  /** Market value of open positions that have a price. */
  currentValue: Decimal;
  /** Unrealised P/L of open positions that have a price. */
  unrealizedPnl: Decimal;
  /** Realised P/L of all positions, open and closed. */
  realizedPnl: Decimal;
  totalPnl: Decimal;
  /** Lifetime BUY cost including fees. */
  capitalDeployed: Decimal;
  /** totalPnl / capitalDeployed * 100. Simple return, not time-weighted. */
  totalReturnPercent: Decimal | null;
}

export interface PortfolioValuation {
  holdings: HoldingValuation[];
  totals: PortfolioTotals;
  pricesComplete: boolean;
  unpricedSymbols: string[];
  /** Positions left out of the totals because their currency has no rate. */
  unconvertedSymbols: string[];
}

const percentOf = (part: Decimal, whole: Decimal): Decimal | null =>
  whole.isZero() ? null : part.div(whole).times(100);

/**
 * Values open positions at the given prices (each in its position's
 * currency) and converts every amount to USD with `rates` (units per USD)
 * before adding anything up. A missing price does not fail the portfolio:
 * that holding gets null market fields and pricesComplete is false. A
 * currency without a rate keeps its native figures but is left out of the
 * USD totals and listed in unconvertedSymbols.
 */
export function valuePortfolio(
  positions: Iterable<Position>,
  prices: ReadonlyMap<string, DecimalInput | null>,
  rates: UsdRates | null = null,
): PortfolioValuation {
  const all = [...positions];
  const open = all.filter((p) => p.quantity.greaterThan(0));
  const unconverted = new Set<string>();
  const usd = (amount: Decimal, position: Position): Decimal | null => {
    const value = toUsd(amount, position.currency, rates);

    if (!value) unconverted.add(position.symbol);

    return value;
  };

  let realizedPnl = toDecimal(0);
  let capitalDeployed = toDecimal(0);

  for (const position of all) {
    const realized = usd(position.realizedPnl, position);
    const deployed = usd(position.capitalDeployed, position);

    if (realized) realizedPnl = realizedPnl.plus(realized);
    if (deployed) capitalDeployed = capitalDeployed.plus(deployed);
  }

  let investedAmount = toDecimal(0);
  let currentValue = toDecimal(0);
  let unrealizedPnl = toDecimal(0);
  const unpricedSymbols: string[] = [];

  const partial = open.map((position) => {
    const rawPrice = prices.get(position.symbol);
    const price =
      rawPrice === undefined || rawPrice === null ? null : toDecimal(rawPrice);
    const costBasisUsd = usd(position.costBasis, position);

    if (costBasisUsd) investedAmount = investedAmount.plus(costBasisUsd);

    if (!price) {
      unpricedSymbols.push(position.symbol);

      return {
        position,
        costBasisUsd,
        price: null,
        marketValue: null,
        unrealized: null,
        marketValueUsd: null,
        unrealizedUsd: null,
      };
    }

    const marketValue = position.quantity.times(price);
    const unrealized = marketValue.minus(position.costBasis);
    const marketValueUsd = usd(marketValue, position);
    const unrealizedUsd = usd(unrealized, position);

    if (marketValueUsd && unrealizedUsd) {
      currentValue = currentValue.plus(marketValueUsd);
      unrealizedPnl = unrealizedPnl.plus(unrealizedUsd);
    }

    return {
      position,
      costBasisUsd,
      price,
      marketValue,
      unrealized,
      marketValueUsd,
      unrealizedUsd,
    };
  });

  const holdings: HoldingValuation[] = partial.map((row) => ({
    symbol: row.position.symbol,
    currency: row.position.currency,
    quantity: row.position.quantity,
    averageCost: averageCost(row.position),
    costBasis: row.position.costBasis,
    realizedPnl: row.position.realizedPnl,
    price: row.price,
    marketValue: row.marketValue,
    unrealizedPnl: row.unrealized,
    unrealizedPnlPercent: row.unrealized
      ? percentOf(row.unrealized, row.position.costBasis)
      : null,
    usdRate: usdRate(row.position.currency, rates),
    costBasisUsd: row.costBasisUsd,
    marketValueUsd: row.marketValueUsd,
    unrealizedPnlUsd: row.unrealizedUsd,
    realizedPnlUsd: toUsd(row.position.realizedPnl, row.position.currency, rates),
    allocationPercent: row.marketValueUsd
      ? percentOf(row.marketValueUsd, currentValue)
      : null,
  }));

  // Largest positions (in USD) first; the rest last, then by symbol.
  holdings.sort((a, b) => {
    if (a.marketValueUsd && b.marketValueUsd) {
      const byValue = b.marketValueUsd.comparedTo(a.marketValueUsd);

      if (byValue !== 0) {
        return byValue;
      }
    } else if (a.marketValueUsd || b.marketValueUsd) {
      return a.marketValueUsd ? -1 : 1;
    }

    return a.symbol.localeCompare(b.symbol);
  });

  const totalPnl = unrealizedPnl.plus(realizedPnl);

  return {
    holdings,
    totals: {
      investedAmount,
      currentValue,
      unrealizedPnl,
      realizedPnl,
      totalPnl,
      capitalDeployed,
      totalReturnPercent: percentOf(totalPnl, capitalDeployed),
    },
    pricesComplete: unpricedSymbols.length === 0,
    unpricedSymbols: unpricedSymbols.sort(),
    unconvertedSymbols: [...unconverted].sort(),
  };
}
