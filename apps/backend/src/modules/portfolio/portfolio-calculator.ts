import type { Decimal } from 'decimal.js';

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
}

export interface Position {
  symbol: string;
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

const emptyPosition = (symbol: string): Position => ({
  symbol,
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
      position = emptyPosition(tx.symbol);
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

export interface HoldingValuation {
  symbol: string;
  quantity: Decimal;
  averageCost: Decimal;
  costBasis: Decimal;
  realizedPnl: Decimal;
  /** null when no live price could be obtained for this symbol. */
  price: Decimal | null;
  marketValue: Decimal | null;
  unrealizedPnl: Decimal | null;
  unrealizedPnlPercent: Decimal | null;
  /** Share of the priced portfolio value, in percent. */
  allocationPercent: Decimal | null;
}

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
}

const percentOf = (part: Decimal, whole: Decimal): Decimal | null =>
  whole.isZero() ? null : part.div(whole).times(100);

/**
 * Values open positions at the given prices. A missing price does not fail
 * the whole portfolio: that holding gets null market fields, the totals
 * cover priced holdings only and pricesComplete is false.
 */
export function valuePortfolio(
  positions: Iterable<Position>,
  prices: ReadonlyMap<string, DecimalInput | null>,
): PortfolioValuation {
  const all = [...positions];
  const open = all.filter((p) => p.quantity.greaterThan(0));

  const realizedPnl = all.reduce(
    (sum, p) => sum.plus(p.realizedPnl),
    toDecimal(0),
  );
  const capitalDeployed = all.reduce(
    (sum, p) => sum.plus(p.capitalDeployed),
    toDecimal(0),
  );

  let investedAmount = toDecimal(0);
  let currentValue = toDecimal(0);
  let unrealizedPnl = toDecimal(0);
  const unpricedSymbols: string[] = [];

  const partial = open.map((position) => {
    const rawPrice = prices.get(position.symbol);
    const price =
      rawPrice === undefined || rawPrice === null ? null : toDecimal(rawPrice);

    investedAmount = investedAmount.plus(position.costBasis);

    if (!price) {
      unpricedSymbols.push(position.symbol);

      return { position, price: null, marketValue: null, unrealized: null };
    }

    const marketValue = position.quantity.times(price);
    const unrealized = marketValue.minus(position.costBasis);

    currentValue = currentValue.plus(marketValue);
    unrealizedPnl = unrealizedPnl.plus(unrealized);

    return { position, price, marketValue, unrealized };
  });

  const holdings: HoldingValuation[] = partial.map(
    ({ position, price, marketValue, unrealized }) => ({
      symbol: position.symbol,
      quantity: position.quantity,
      averageCost: averageCost(position),
      costBasis: position.costBasis,
      realizedPnl: position.realizedPnl,
      price,
      marketValue,
      unrealizedPnl: unrealized,
      unrealizedPnlPercent: unrealized
        ? percentOf(unrealized, position.costBasis)
        : null,
      allocationPercent: marketValue
        ? percentOf(marketValue, currentValue)
        : null,
    }),
  );

  // Largest positions first; unpriced holdings last, then by symbol.
  holdings.sort((a, b) => {
    if (a.marketValue && b.marketValue) {
      const byValue = b.marketValue.comparedTo(a.marketValue);

      if (byValue !== 0) {
        return byValue;
      }
    } else if (a.marketValue || b.marketValue) {
      return a.marketValue ? -1 : 1;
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
  };
}
