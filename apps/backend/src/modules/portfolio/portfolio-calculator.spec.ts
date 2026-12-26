import {
  averageCost,
  InsufficientHoldingsError,
  LedgerTransaction,
  Position,
  replayTransactions,
  valuePortfolio,
} from './portfolio-calculator';
import { TransactionType } from './portfolio.constants';
import { formatDecimal, toDecimal } from './portfolio-decimal';

const { BUY, SELL } = TransactionType;

/** ObjectId-like 24-char hex id; a higher n means it was recorded later. */
const id = (n: number): string => n.toString(16).padStart(24, '0');

const tx = (
  n: number,
  type: TransactionType,
  symbol: string,
  quantity: string,
  price: string,
  date: string,
  fees = '0',
): LedgerTransaction => ({
  id: id(n),
  symbol,
  type,
  quantity,
  price,
  fees,
  executedAt: new Date(date),
});

const position = (txns: LedgerTransaction[], symbol = 'AAPL'): Position => {
  const p = replayTransactions(txns).get(symbol);

  if (!p) {
    throw new Error(`no position for ${symbol}`);
  }

  return p;
};

const catchOversell = (txns: LedgerTransaction[]): InsufficientHoldingsError => {
  try {
    replayTransactions(txns);
  } catch (error) {
    if (error instanceof InsufficientHoldingsError) {
      return error;
    }

    throw error;
  }

  throw new Error('expected InsufficientHoldingsError');
};

describe('replayTransactions (weighted average cost)', () => {
  const buy10 = tx(1, BUY, 'AAPL', '10', '100', '2026-01-01', '1');
  const sell4 = tx(2, SELL, 'AAPL', '4', '120', '2026-02-01', '1');

  it('BUY includes fees in cost basis', () => {
    const p = position([buy10]);

    expect(p.quantity.toString()).toBe('10');
    expect(p.costBasis.toString()).toBe('1001');
    expect(averageCost(p).toString()).toBe('100.1');
  });

  it('partial SELL books realised P/L and keeps average cost', () => {
    const p = position([buy10, sell4]);

    // proceeds 4*120-1 = 479; cost removed 1001*4/10 = 400.4
    expect(p.realizedPnl.toString()).toBe('78.6');
    expect(p.quantity.toString()).toBe('6');
    expect(p.costBasis.toString()).toBe('600.6');
    expect(averageCost(p).toString()).toBe('100.1');
  });

  it('full exit leaves zero quantity and zero cost basis', () => {
    const p = position([
      buy10,
      sell4,
      tx(3, SELL, 'AAPL', '6', '90', '2026-03-01'),
    ]);

    // 78.6 + (540 - 600.6)
    expect(p.realizedPnl.toString()).toBe('18');
    expect(p.quantity.isZero()).toBe(true);
    expect(p.costBasis.isZero()).toBe(true);
  });

  it('buying again after a full exit starts a fresh cost basis', () => {
    const p = position([
      tx(1, BUY, 'AAPL', '10', '100', '2026-01-01'),
      tx(2, SELL, 'AAPL', '10', '110', '2026-02-01'),
      tx(3, BUY, 'AAPL', '5', '50', '2026-03-01'),
    ]);

    expect(p.quantity.toString()).toBe('5');
    expect(p.costBasis.toString()).toBe('250');
    expect(averageCost(p).toString()).toBe('50');
    expect(p.realizedPnl.toString()).toBe('100'); // kept from the first round trip
    expect(p.capitalDeployed.toString()).toBe('1250');
  });

  it('rejects selling more than is held', () => {
    const error = catchOversell([
      tx(1, BUY, 'AAPL', '5', '100', '2026-01-01'),
      tx(2, SELL, 'AAPL', '6', '100', '2026-01-02'),
    ]);

    expect(error.transactionId).toBe(id(2));
    expect(error.requested).toBe('6');
    expect(error.available).toBe('5');
  });

  it('keeps symbols independent', () => {
    const positions = replayTransactions([
      tx(1, BUY, 'AAPL', '5', '100', '2026-01-01'),
      tx(2, BUY, 'MSFT', '3', '300', '2026-01-01'),
      tx(3, SELL, 'MSFT', '3', '310', '2026-01-02'),
    ]);

    expect(positions.get('AAPL')?.quantity.toString()).toBe('5');
    expect(positions.get('MSFT')?.quantity.isZero()).toBe(true);
    expect(positions.get('MSFT')?.realizedPnl.toString()).toBe('30');
  });
});

describe('ordering', () => {
  it('rejects a backdated SELL placed before the shares were bought', () => {
    // SELL recorded after the BUY, but dated before it.
    const error = catchOversell([
      tx(1, BUY, 'AAPL', '10', '100', '2026-01-10'),
      tx(2, SELL, 'AAPL', '5', '100', '2026-01-05'),
    ]);

    expect(error.transactionId).toBe(id(2));
    expect(error.available).toBe('0');
  });

  it('applies a valid backdated SELL at its own date, not when it was recorded', () => {
    const p = position([
      tx(1, BUY, 'AAPL', '10', '100', '2026-01-01'),
      tx(2, BUY, 'AAPL', '10', '200', '2026-01-20'),
      tx(3, SELL, 'AAPL', '5', '150', '2026-01-10'), // recorded last
    ]);

    // At Jan 10 only the 100-cost lot exists: realised 5 * (150 - 100).
    // Recorded order would have used avg 150 and realised 0.
    expect(p.realizedPnl.toString()).toBe('250');
    expect(p.quantity.toString()).toBe('15');
    expect(p.costBasis.toString()).toBe('2500');
    expect(formatDecimal(averageCost(p), 6)).toBe('166.666667');
  });

  it('applies trades with the same timestamp in the order they were recorded', () => {
    const at = '2026-01-15T14:30:00.000Z';

    const ok = position([
      tx(2, SELL, 'AAPL', '10', '120', at),
      tx(1, BUY, 'AAPL', '10', '100', at),
    ]);

    expect(ok.quantity.isZero()).toBe(true);
    expect(ok.realizedPnl.toString()).toBe('200');

    // Same timestamp, but the SELL was recorded first: nothing is held yet.
    const error = catchOversell([
      tx(1, SELL, 'AAPL', '10', '120', at),
      tx(2, BUY, 'AAPL', '10', '100', at),
    ]);

    expect(error.transactionId).toBe(id(1));
  });

  it('gives the same result whatever order the input arrives in', () => {
    const txns = [
      tx(1, BUY, 'AAPL', '10', '100', '2026-01-01'),
      tx(2, SELL, 'AAPL', '3', '130', '2026-01-05'),
      tx(3, BUY, 'AAPL', '2', '90', '2026-01-09'),
    ];
    const a = position(txns);
    const b = position([...txns].reverse());

    expect(b.quantity.equals(a.quantity)).toBe(true);
    expect(b.costBasis.equals(a.costBasis)).toBe(true);
    expect(b.realizedPnl.equals(a.realizedPnl)).toBe(true);
  });
});

describe('deleting a transaction (replay without it)', () => {
  const buy = tx(1, BUY, 'AAPL', '10', '100', '2026-01-01');
  const sell = tx(2, SELL, 'AAPL', '6', '120', '2026-01-02');

  it('rejects removing a BUY that a later SELL depends on', () => {
    expect(() => replayTransactions([sell])).toThrow(InsufficientHoldingsError);
  });

  it('removing a SELL restores the shares and undoes its realised P/L', () => {
    const p = position([buy]);

    expect(p.quantity.toString()).toBe('10');
    expect(p.realizedPnl.isZero()).toBe(true);
  });
});

describe('precision', () => {
  it('adds fractional quantities exactly (no 0.30000000000000004)', () => {
    const p = position([
      tx(1, BUY, 'AAPL', '0.1', '0.1', '2026-01-01'),
      tx(2, BUY, 'AAPL', '0.2', '0.2', '2026-01-02'),
    ]);

    expect(p.quantity.toString()).toBe('0.3');
    expect(p.costBasis.toString()).toBe('0.05');
  });

  it('a non-terminating average cost leaves no residue after a full exit', () => {
    const p = position([
      tx(1, BUY, 'AAPL', '3', '10', '2026-01-01', '1'), // avg 31/3
      tx(2, SELL, 'AAPL', '1', '10', '2026-01-02'),
      tx(3, SELL, 'AAPL', '2', '10', '2026-01-03'),
    ]);

    expect(p.costBasis.isZero()).toBe(true);
    expect(p.realizedPnl.toString()).toBe('-1'); // 30 proceeds - 31 cost, exactly
  });

  it('handles 8-decimal fractional shares', () => {
    const p = position([
      tx(1, BUY, 'AAPL', '0.12345678', '200', '2026-01-01'),
      tx(2, SELL, 'AAPL', '0.12345678', '250', '2026-01-02'),
    ]);

    expect(p.quantity.isZero()).toBe(true);
    expect(p.realizedPnl.toString()).toBe('6.172839');
  });
});

describe('valuePortfolio', () => {
  const positions = replayTransactions([
    tx(1, BUY, 'AAPL', '10', '100', '2026-01-01'), // cost 1000
    tx(2, BUY, 'MSFT', '5', '200', '2026-01-01'), // cost 1000
    tx(3, BUY, 'TSLA', '4', '50', '2026-01-01'),
    tx(4, SELL, 'TSLA', '4', '75', '2026-01-02'), // closed, realised +100
  ]).values();

  it('computes totals, per-holding P/L and allocation', () => {
    const v = valuePortfolio(
      positions,
      new Map([
        ['AAPL', '120'],
        ['MSFT', '180'],
      ]),
    );

    expect(v.pricesComplete).toBe(true);
    expect(v.holdings.map((h) => h.symbol)).toEqual(['AAPL', 'MSFT']); // closed TSLA excluded

    const [aapl, msft] = v.holdings;

    expect(aapl.marketValue?.toString()).toBe('1200');
    expect(aapl.unrealizedPnl?.toString()).toBe('200');
    expect(aapl.unrealizedPnlPercent?.toString()).toBe('20');
    expect(formatDecimal(aapl.allocationPercent!, 2)).toBe('57.14');
    expect(msft.unrealizedPnl?.toString()).toBe('-100');
    expect(formatDecimal(msft.allocationPercent!, 2)).toBe('42.86');

    expect(v.totals.investedAmount.toString()).toBe('2000');
    expect(v.totals.currentValue.toString()).toBe('2100');
    expect(v.totals.unrealizedPnl.toString()).toBe('100');
    expect(v.totals.realizedPnl.toString()).toBe('100');
    expect(v.totals.totalPnl.toString()).toBe('200');
    expect(v.totals.capitalDeployed.toString()).toBe('2200');
    expect(formatDecimal(v.totals.totalReturnPercent!, 2)).toBe('9.09');
  });

  it('degrades gracefully when a price is missing', () => {
    const v = valuePortfolio(
      replayTransactions([
        tx(1, BUY, 'AAPL', '10', '100', '2026-01-01'),
        tx(2, BUY, 'MSFT', '5', '200', '2026-01-01'),
      ]).values(),
      new Map([
        ['AAPL', '120'],
        ['MSFT', null],
      ]),
    );

    expect(v.pricesComplete).toBe(false);
    expect(v.unpricedSymbols).toEqual(['MSFT']);

    const msft = v.holdings[1];

    expect(msft.symbol).toBe('MSFT');
    expect(msft.price).toBeNull();
    expect(msft.marketValue).toBeNull();
    expect(msft.allocationPercent).toBeNull();
    expect(v.holdings[0].allocationPercent?.toString()).toBe('100');
    expect(v.totals.investedAmount.toString()).toBe('2000'); // all holdings
    expect(v.totals.currentValue.toString()).toBe('1200'); // priced only
  });

  it('returns zeros and a null return for an empty portfolio', () => {
    const v = valuePortfolio([], new Map());

    expect(v.holdings).toEqual([]);
    expect(v.pricesComplete).toBe(true);
    expect(v.totals.currentValue.isZero()).toBe(true);
    expect(v.totals.totalReturnPercent).toBeNull();
  });
});

describe('formatDecimal', () => {
  it('rounds half-up at the API boundary and never returns -0.00', () => {
    expect(formatDecimal(toDecimal('2.345'), 2)).toBe('2.35');
    expect(formatDecimal(toDecimal('-2.345'), 2)).toBe('-2.35');
    expect(formatDecimal(toDecimal('1523.4'), 2)).toBe('1523.40');
    expect(formatDecimal(toDecimal('-0.001'), 2)).toBe('0.00');
  });
});

describe('mixed USD + INR portfolio', () => {
  const inr = (t: LedgerTransaction): LedgerTransaction => ({
    ...t,
    currency: 'INR',
  });
  const ledger = [
    // AAPL: 10 @ $100, sell 5 @ $120 → realised $100, 5 left (cost $500).
    tx(1, BUY, 'AAPL', '10', '100', '2026-01-01'),
    tx(2, SELL, 'AAPL', '5', '120', '2026-02-01'),
    // INFY.NS: 20 @ ₹1,500 + ₹100 fees, sell 10 @ ₹1,700 → realised ₹1,950.
    inr(tx(3, BUY, 'INFY.NS', '20', '1500', '2026-01-03', '100')),
    inr(tx(4, SELL, 'INFY.NS', '10', '1700', '2026-02-03')),
  ];
  const rates = { USD: '1', INR: '83.5' };

  it('replays each symbol in its own currency', () => {
    const infy = position(ledger, 'INFY.NS');

    expect(infy.currency).toBe('INR');
    expect(infy.costBasis.toFixed()).toBe('15050');
    expect(infy.realizedPnl.toFixed()).toBe('1950');
    expect(position(ledger).currency).toBe('USD');
  });

  it('converts every holding to USD before totals and allocation', () => {
    const v = valuePortfolio(
      replayTransactions(ledger).values(),
      new Map([
        ['AAPL', '130'],
        ['INFY.NS', '1670'],
      ]),
      rates,
    );
    const usd = (value: string) => toDecimal(value).div('83.5');
    const infy = v.holdings.find((h) => h.symbol === 'INFY.NS');

    // Native INR figures are kept as they are.
    expect(infy?.marketValue?.toFixed()).toBe('16700');
    expect(infy?.unrealizedPnl?.toFixed()).toBe('1650');
    // USD figures: cost and value at the same current rate.
    expect(infy?.marketValueUsd?.equals(usd('16700'))).toBe(true);
    expect(infy?.costBasisUsd?.equals(usd('15050'))).toBe(true);

    expect(v.totals.currentValue.equals(toDecimal(650).plus(usd('16700')))).toBe(true);
    expect(v.totals.investedAmount.equals(toDecimal(500).plus(usd('15050')))).toBe(true);
    expect(v.totals.realizedPnl.equals(toDecimal(100).plus(usd('1950')))).toBe(true);
    expect(
      v.totals.capitalDeployed.equals(toDecimal(1000).plus(usd('30100'))),
    ).toBe(true);

    // Never INR added to USD: 650 + 16,700 would be 17,350.
    expect(v.totals.currentValue.lessThan(1000)).toBe(true);

    const sum = v.holdings.reduce(
      (total, h) => total.plus(h.allocationPercent ?? 0),
      toDecimal(0),
    );

    expect(formatDecimal(sum, 2)).toBe('100.00');
    expect(v.holdings[0].symbol).toBe('AAPL'); // $650 > ₹16,700 / 83.5 ≈ $200
    expect(v.unconvertedSymbols).toEqual([]);
  });

  it('leaves a currency without a rate out of the USD totals', () => {
    const v = valuePortfolio(
      replayTransactions(ledger).values(),
      new Map([
        ['AAPL', '130'],
        ['INFY.NS', '1670'],
      ]),
      null,
    );

    expect(v.unconvertedSymbols).toEqual(['INFY.NS']);
    expect(v.totals.currentValue.toFixed()).toBe('650');
    expect(v.totals.realizedPnl.toFixed()).toBe('100');
    expect(
      v.holdings.find((h) => h.symbol === 'INFY.NS')?.allocationPercent,
    ).toBeNull();
  });
});
