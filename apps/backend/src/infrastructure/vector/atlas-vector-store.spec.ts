jest.mock('../ai/gemini.client', () => ({ EMBEDDING_DIMENSIONS: 768 }));

import {
  ATLAS_CHUNKS_COLLECTION,
  ATLAS_VECTOR_INDEX,
  AtlasVectorStore,
} from './atlas-vector-store';
import { VectorStoreUnavailableError } from './vector-store.errors';

type Row = Record<string, unknown> & { embedding: number[] };
type Stage = Record<string, Record<string, unknown>>;
type EqFilter = { $and: Record<string, { $eq: unknown }>[] };

const USER_A = 'user-a';
const USER_B = 'user-b';

const cosine = (a: number[], b: number[]) => {
  const dot = a.reduce((sum, v, i) => sum + v * b[i], 0);
  const norm = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));

  return dot / (norm(a) * norm(b));
};

/** In-memory stand-in for an Atlas collection with a vector index. */
function fakeAtlas() {
  const rows: Row[] = [];
  const state = {
    collectionExists: true,
    index: {
      name: ATLAS_VECTOR_INDEX,
      status: 'READY',
      queryable: true,
      latestDefinition: {
        fields: [
          {
            type: 'vector',
            path: 'embedding',
            numDimensions: 768,
            similarity: 'cosine',
          },
          { type: 'filter', path: 'userId' },
          { type: 'filter', path: 'documentId' },
        ],
      },
    } as Record<string, unknown> | null,
    /** Rows the search index has caught up with (eventual consistency). */
    indexedCount: Infinity,
    listError: null as Error | null,
  };

  const matches = (row: Row, filter: EqFilter) =>
    filter.$and.every((cond) =>
      Object.entries(cond).every(([key, { $eq }]) => row[key] === $eq),
    );

  const collection = {
    createIndex: jest.fn(() => Promise.resolve('userId_1_documentId_1')),
    listSearchIndexes: jest.fn(() => ({
      toArray: () =>
        state.listError
          ? Promise.reject(state.listError)
          : Promise.resolve(state.index ? [state.index] : []),
    })),
    createSearchIndex: jest.fn((description: Record<string, unknown>) => {
      state.index = { ...description, status: 'PENDING', queryable: false };
      return Promise.resolve(ATLAS_VECTOR_INDEX);
    }),
    updateSearchIndex: jest.fn(() => Promise.resolve()),
    insertMany: jest.fn((docs: Row[]) => {
      rows.push(...docs);
      return Promise.resolve({ insertedCount: docs.length });
    }),
    deleteMany: jest.fn(
      (filter: Record<string, { $eq: unknown }>) => {
        const keep = rows.filter(
          (row) =>
            !Object.entries(filter).every(([k, { $eq }]) => row[k] === $eq),
        );
        const deletedCount = rows.length - keep.length;

        rows.splice(0, rows.length, ...keep);
        return Promise.resolve({ deletedCount });
      },
    ),
    aggregate: jest.fn((pipeline: Stage[]) => {
      const search = pipeline[0].$vectorSearch as {
        queryVector: number[];
        limit: number;
        filter: EqFilter;
      };
      const found = rows
        .slice(0, state.indexedCount)
        .filter((row) => matches(row, search.filter))
        .map((row) => ({
          ...row,
          score: cosine(row.embedding, search.queryVector),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, search.limit);
      const result: unknown[] = pipeline[1].$count
        ? [{ found: found.length }]
        : found;

      return { toArray: () => Promise.resolve(result) };
    }),
  };
  const db = {
    listCollections: jest.fn(() => ({
      toArray: () =>
        Promise.resolve(
          state.collectionExists ? [{ name: ATLAS_CHUNKS_COLLECTION }] : [],
        ),
    })),
    createCollection: jest.fn(() => {
      state.collectionExists = true;
      return Promise.resolve();
    }),
    collection: jest.fn(() => collection),
  };
  const store = new AtlasVectorStore({ db } as never);

  return { store, state, rows, collection, db };
}

const chunk = (userId: string, documentId: string, vector: number[], i = 0) => ({
  vector,
  payload: {
    userId,
    documentId,
    fileName: `${documentId}.pdf`,
    page: 1,
    chunkIndex: i,
    text: `${userId} secret ${i}`,
  },
});

describe('AtlasVectorStore', () => {
  it('creates the collection and a 768-d cosine index with userId and documentId filters when missing', async () => {
    const ctx = fakeAtlas();

    ctx.state.collectionExists = false;
    ctx.state.index = null;

    await expect(ctx.store.assertAvailable()).rejects.toBeInstanceOf(
      VectorStoreUnavailableError,
    );

    expect(ctx.db.createCollection).toHaveBeenCalledWith(
      ATLAS_CHUNKS_COLLECTION,
    );
    expect(ctx.collection.createSearchIndex).toHaveBeenCalledWith({
      name: ATLAS_VECTOR_INDEX,
      type: 'vectorSearch',
      definition: {
        fields: [
          {
            type: 'vector',
            path: 'embedding',
            numDimensions: 768,
            similarity: 'cosine',
          },
          { type: 'filter', path: 'userId' },
          { type: 'filter', path: 'documentId' },
        ],
      },
    });

    // Usable once Atlas reports the index as queryable; not created twice.
    ctx.state.index = { ...ctx.state.index!, status: 'READY', queryable: true };
    await expect(ctx.store.assertAvailable()).resolves.toBeUndefined();
    expect(ctx.collection.createSearchIndex).toHaveBeenCalledTimes(1);
  });

  it('is unavailable (503 upstream) when search indexes are not supported, and init never throws', async () => {
    const ctx = fakeAtlas();

    ctx.state.listError = new Error(
      'Search index commands are only supported with Atlas',
    );

    await expect(ctx.store.init()).resolves.toBeUndefined();
    await expect(ctx.store.assertAvailable()).rejects.toBeInstanceOf(
      VectorStoreUnavailableError,
    );
    await expect(
      ctx.store.search(USER_A, [1, 0], { limit: 3 }),
    ).rejects.toBeInstanceOf(VectorStoreUnavailableError);
  });

  it('is unavailable while the index is FAILED or still building', async () => {
    const ctx = fakeAtlas();

    ctx.state.index = { ...ctx.state.index, status: 'FAILED', queryable: false };
    await expect(ctx.store.assertAvailable()).rejects.toBeInstanceOf(
      VectorStoreUnavailableError,
    );

    ctx.state.index = { ...ctx.state.index, status: 'BUILDING' };
    await expect(ctx.store.assertAvailable()).rejects.toBeInstanceOf(
      VectorStoreUnavailableError,
    );
  });

  it('puts the userId (and documentId) filter inside $vectorSearch itself', async () => {
    const ctx = fakeAtlas();

    await ctx.store.search(USER_A, [1, 0], { limit: 5 });
    await ctx.store.search(USER_A, [1, 0], { limit: 5, documentId: 'doc-1' });
    await ctx.store.countSearchable(USER_A, 'doc-1', [1, 0], 4);

    const stages = ctx.collection.aggregate.mock.calls.map(
      ([pipeline]) => pipeline[0].$vectorSearch,
    );

    expect(stages[0]).toMatchObject({
      index: ATLAS_VECTOR_INDEX,
      path: 'embedding',
      limit: 5,
      filter: { $and: [{ userId: { $eq: USER_A } }] },
    });
    expect(stages[1].filter).toEqual({
      $and: [{ userId: { $eq: USER_A } }, { documentId: { $eq: 'doc-1' } }],
    });
    expect(stages[2]).toMatchObject({
      exact: true,
      limit: 4,
      filter: {
        $and: [{ userId: { $eq: USER_A } }, { documentId: { $eq: 'doc-1' } }],
      },
    });
  });

  it("never returns or deletes another user's chunks", async () => {
    const ctx = fakeAtlas();

    await ctx.store.upsertChunks([
      chunk(USER_A, 'doc-a', [1, 0]),
      chunk(USER_B, 'doc-b', [1, 0]),
      chunk(USER_B, 'doc-a', [1, 0.1]), // same documentId, other owner
    ]);

    const results = await ctx.store.search(USER_A, [1, 0], { limit: 10 });

    expect(results.map((r) => r.text)).toEqual(['user-a secret 0']);
    expect(results.every((r) => r.userId === USER_A)).toBe(true);

    // User A cannot delete user B's document by guessing its id.
    await ctx.store.deleteDocument(USER_A, 'doc-b');
    expect(ctx.rows).toHaveLength(3);

    await ctx.store.deleteDocument(USER_A, 'doc-a');
    expect(ctx.rows.map((r) => r.userId)).toEqual([USER_B, USER_B]);
    expect(ctx.collection.deleteMany).toHaveBeenLastCalledWith({
      userId: { $eq: USER_A },
      documentId: { $eq: 'doc-a' },
    });
  });

  it('drops a row of another user even if the store returned one', async () => {
    const ctx = fakeAtlas();

    ctx.collection.aggregate.mockReturnValueOnce({
      toArray: () =>
        Promise.resolve([
          { userId: USER_B, documentId: 'x', text: 'leak', score: 0.9 },
          { userId: USER_A, documentId: 'y', text: 'mine', score: 0.8 },
        ]),
    });

    const results = await ctx.store.search(USER_A, [1, 0], { limit: 5 });

    expect(results.map((r) => r.text)).toEqual(['mine']);
  });

  it('stores the embedding with the chunk and counts only what the index has caught up with', async () => {
    const ctx = fakeAtlas();

    ctx.state.indexedCount = 1;
    await ctx.store.upsertChunks([
      chunk(USER_A, 'doc-a', [1, 0], 0),
      chunk(USER_A, 'doc-a', [0, 1], 1),
    ]);

    expect(ctx.rows[0]).toMatchObject({
      userId: USER_A,
      documentId: 'doc-a',
      embedding: [1, 0],
    });
    await expect(
      ctx.store.countSearchable(USER_A, 'doc-a', [1, 0], 2),
    ).resolves.toBe(1);

    ctx.state.indexedCount = Infinity;
    await expect(
      ctx.store.countSearchable(USER_A, 'doc-a', [1, 0], 2),
    ).resolves.toBe(2);
    await expect(
      ctx.store.countSearchable(USER_B, 'doc-a', [1, 0], 2),
    ).resolves.toBe(0);
  });
});
