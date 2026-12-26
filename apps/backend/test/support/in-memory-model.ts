import { Types } from 'mongoose';

/**
 * A tiny in-memory stand-in for a Mongoose model, enough for the alert and
 * notification services: equality filters (ObjectId/Decimal128 compared by
 * string), `$lte`, `$min`/`$group` free. Every read/check/write of one call
 * happens synchronously, so a conditional update is atomic like in MongoDB.
 */

export type Row = Record<string, unknown> & { _id: Types.ObjectId };

const same = (a: unknown, b: unknown): boolean => {
  if (a === null || a === undefined || b === null || b === undefined) {
    return (a ?? null) === (b ?? null);
  }

  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();

  return typeof a === 'object' || typeof b === 'object'
    ? String(a) === String(b)
    : a === b;
};

export function matches(row: Row, filter: Record<string, unknown>): boolean {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = row[key];

    if (
      expected !== null &&
      typeof expected === 'object' &&
      '$lte' in (expected as object)
    ) {
      return String(actual) <= String((expected as { $lte: unknown }).$lte);
    }

    if (
      expected !== null &&
      typeof expected === 'object' &&
      '$gt' in (expected as object)
    ) {
      return Number(actual) > Number((expected as { $gt: unknown }).$gt);
    }

    return same(actual, expected);
  });
}

const chain = <T>(produce: () => T) => {
  let sortSpec: Record<string, 1 | -1> | null = null;
  let skipN = 0;
  let limitN: number | null = null;

  const q = {
    sort(spec: Record<string, 1 | -1>) {
      sortSpec = spec;
      return q;
    },
    skip(n: number) {
      skipN = n;
      return q;
    },
    limit(n: number) {
      limitN = n;
      return q;
    },
    session() {
      return q;
    },
    lean() {
      return q;
    },
    exec(): Promise<T> {
      let result = produce();

      if (Array.isArray(result)) {
        let rows = [...result] as Row[];

        if (sortSpec) {
          const entries = Object.entries(sortSpec);

          rows.sort((a, b) => {
            for (const [key, dir] of entries) {
              const x = a[key] instanceof Date ? (a[key] as Date).getTime() : String(a[key]);
              const y = b[key] instanceof Date ? (b[key] as Date).getTime() : String(b[key]);

              if (x < y) return -dir;
              if (x > y) return dir;
            }

            return 0;
          });
        }

        rows = rows.slice(skipN, limitN === null ? undefined : skipN + limitN);
        result = rows as T;
      }

      return Promise.resolve(result);
    },
  };

  return q;
};

export class InMemoryModel {
  rows: Row[] = [];

  /** Unique constraint checked on insert (like a unique index), if set. */
  constructor(
    private readonly unique?: {
      fields: string[];
      when?: (row: Row) => boolean;
    },
  ) {}

  seed(row: Partial<Row>): Row {
    const full = {
      _id: new Types.ObjectId(),
      createdAt: new Date(),
      ...row,
    } as Row;

    this.rows.push(full);

    return full;
  }

  private insert(doc: Record<string, unknown>): Row {
    const row = { _id: new Types.ObjectId(), createdAt: new Date(), ...doc } as Row;
    const unique = this.unique;

    if (
      unique &&
      (!unique.when || unique.when(row)) &&
      this.rows.some(
        (other) =>
          (!unique.when || unique.when(other)) &&
          unique.fields.every((f) => same(other[f], row[f])),
      )
    ) {
      throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    }

    this.rows.push(row);

    return row;
  }

  create = jest.fn((doc: Record<string, unknown> | Record<string, unknown>[]) => {
    if (Array.isArray(doc)) {
      return Promise.resolve(doc.map((d) => this.insert(d)));
    }

    const row = this.insert(doc);

    return Promise.resolve({ ...row, toObject: () => ({ ...row }) });
  });

  exists = jest.fn((filter: Record<string, unknown>) =>
    chain(() => {
      const row = this.rows.find((r) => matches(r, filter));

      return row ? { _id: row._id } : null;
    }),
  );

  countDocuments = jest.fn((filter: Record<string, unknown>) =>
    chain(() => this.rows.filter((r) => matches(r, filter)).length),
  );

  find = jest.fn((filter: Record<string, unknown>) =>
    chain(() => this.rows.filter((r) => matches(r, filter)).map((r) => ({ ...r }))),
  );

  findOne = jest.fn((filter: Record<string, unknown>) =>
    chain(() => {
      const row = this.rows.find((r) => matches(r, filter));

      return row ? { ...row } : null;
    }),
  );

  findOneAndUpdate = jest.fn(
    (filter: Record<string, unknown>, update: { $set: Record<string, unknown> }) =>
      chain(() => {
        const row = this.rows.find((r) => matches(r, filter));

        if (!row) return null;

        Object.assign(row, update.$set);

        return { ...row };
      }),
  );

  updateOne = jest.fn(
    (filter: Record<string, unknown>, update: { $set: Record<string, unknown> }) =>
      chain(() => {
        const row = this.rows.find((r) => matches(r, filter));

        if (row) Object.assign(row, update.$set);

        return { modifiedCount: row ? 1 : 0 };
      }),
  );

  updateMany = jest.fn(
    (filter: Record<string, unknown>, update: { $set: Record<string, unknown> }) =>
      chain(() => {
        const rows = this.rows.filter((r) => matches(r, filter));

        rows.forEach((r) => Object.assign(r, update.$set));

        return { modifiedCount: rows.length };
      }),
  );

  findOneAndDelete = jest.fn((filter: Record<string, unknown>) =>
    chain(() => {
      const index = this.rows.findIndex((r) => matches(r, filter));

      return index >= 0 ? this.rows.splice(index, 1)[0] : null;
    }),
  );

  deleteMany = jest.fn((filter: Record<string, unknown>) =>
    chain(() => {
      const before = this.rows.length;

      this.rows = this.rows.filter((r) => !matches(r, filter));

      return { deletedCount: before - this.rows.length };
    }),
  );

  deleteOne = jest.fn((filter: Record<string, unknown>) =>
    chain(() => {
      const index = this.rows.findIndex((r) => matches(r, filter));

      if (index >= 0) this.rows.splice(index, 1);

      return { deletedCount: index >= 0 ? 1 : 0 };
    }),
  );

  /** Only the price-alert "symbols to check" pipeline. */
  aggregate = jest.fn(
    (
      pipeline: [
        { $match: Record<string, unknown> },
        unknown,
        unknown,
        { $limit: number },
      ],
    ) =>
      chain(() => {
        const bySymbol = new Map<string, number>();

        for (const row of this.rows.filter((r) => matches(r, pipeline[0].$match))) {
          const symbol = String(row.symbol);
          const at = row.lastCheckedAt instanceof Date ? row.lastCheckedAt.getTime() : -1;

          bySymbol.set(symbol, Math.min(bySymbol.get(symbol) ?? Infinity, at));
        }

        return [...bySymbol]
          .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
          .slice(0, pipeline[3].$limit)
          .map(([symbol]) => ({ _id: symbol }));
      }),
  );
}

/** Connection whose transactions just run the callback once. */
export const fakeConnection = () => ({
  startSession: jest.fn(() =>
    Promise.resolve({
      withTransaction: async (fn: () => Promise<void>) => {
        await fn();
      },
      endSession: jest.fn(() => Promise.resolve()),
    }),
  ),
});
