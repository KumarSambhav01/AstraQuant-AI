type Call = [string, Record<string, unknown>];

const client = {
  collectionExists: jest.fn<Promise<{ exists: boolean }>, [string]>(),
  createCollection: jest.fn<Promise<boolean>, Call>(),
  createPayloadIndex: jest.fn<Promise<unknown>, Call>(),
  upsert: jest.fn<Promise<unknown>, Call>(),
  query: jest.fn<Promise<unknown>, Call>(),
  delete: jest.fn<Promise<unknown>, Call>(),
  count: jest.fn<Promise<{ count: number }>, Call>(),
};

jest.mock('@astraquant/shared-config', () => ({
  env: { QDRANT_URL: 'http://qdrant.test:6333' },
}));
jest.mock('../ai/gemini.client', () => ({ EMBEDDING_DIMENSIONS: 768 }));
jest.mock('@qdrant/js-client-rest', () => ({
  QdrantClient: jest.fn(() => client),
}));

import {
  DOCUMENT_CHUNKS_COLLECTION,
  QdrantVectorStore as VectorStoreService,
} from './qdrant-vector-store';
import { VectorStoreUnavailableError } from './vector-store.errors';

const USER = 'user-a';

describe('QdrantVectorStore', () => {
  beforeEach(() => {
    Object.values(client).forEach((fn) => fn.mockReset());
    client.collectionExists.mockResolvedValue({ exists: true });
  });

  it('creates a cosine collection with userId and documentId indexes when missing', async () => {
    client.collectionExists.mockResolvedValue({ exists: false });

    await new VectorStoreService().assertAvailable();

    expect(client.createCollection).toHaveBeenCalledWith(
      DOCUMENT_CHUNKS_COLLECTION,
      {
        vectors: { size: 768, distance: 'Cosine' },
      },
    );
    expect(
      client.createPayloadIndex.mock.calls.map(([, opts]) => opts.field_name),
    ).toEqual(['userId', 'documentId']);
  });

  it('always filters searches by userId, plus documentId when given', async () => {
    client.query.mockResolvedValue({ points: [] });
    const store = new VectorStoreService();

    await store.search(USER, [0.1], { limit: 5 });
    await store.search(USER, [0.1], { documentId: 'doc-1', limit: 5 });

    expect(client.query.mock.calls[0][1].filter).toEqual({
      must: [{ key: 'userId', match: { value: USER } }],
    });
    expect(client.query.mock.calls[1][1].filter).toEqual({
      must: [
        { key: 'userId', match: { value: USER } },
        { key: 'documentId', match: { value: 'doc-1' } },
      ],
    });
  });

  it('drops any point whose payload belongs to another user', async () => {
    client.query.mockResolvedValue({
      points: [
        {
          score: 0.9,
          payload: {
            userId: 'user-b',
            documentId: 'x',
            fileName: 'b.pdf',
            page: 1,
            chunkIndex: 0,
            text: 'secret',
          },
        },
        {
          score: 0.8,
          payload: {
            userId: USER,
            documentId: 'y',
            fileName: 'a.pdf',
            page: 2,
            chunkIndex: 1,
            text: 'mine',
          },
        },
      ],
    });

    const result = await new VectorStoreService().search(USER, [0.1], {
      limit: 5,
    });

    expect(result.map((r) => r.text)).toEqual(['mine']);
  });

  it('deletes only the vectors of the user document', async () => {
    await new VectorStoreService().deleteDocument(USER, 'doc-1');

    expect(client.delete).toHaveBeenCalledWith(DOCUMENT_CHUNKS_COLLECTION, {
      wait: true,
      filter: {
        must: [
          { key: 'userId', match: { value: USER } },
          { key: 'documentId', match: { value: 'doc-1' } },
        ],
      },
    });
  });

  it('counts searchable chunks of the user document only', async () => {
    client.count.mockResolvedValue({ count: 12 });

    await expect(
      new VectorStoreService().countSearchable(USER, 'doc-1', [0.1], 10),
    ).resolves.toBe(10);
    expect(client.count).toHaveBeenCalledWith(DOCUMENT_CHUNKS_COLLECTION, {
      exact: true,
      filter: {
        must: [
          { key: 'userId', match: { value: USER } },
          { key: 'documentId', match: { value: 'doc-1' } },
        ],
      },
    });
  });

  it('turns a Qdrant outage into VectorStoreUnavailableError and retries setup later', async () => {
    client.collectionExists.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const store = new VectorStoreService();

    await expect(store.assertAvailable()).rejects.toBeInstanceOf(
      VectorStoreUnavailableError,
    );
    await expect(store.assertAvailable()).resolves.toBeUndefined();

    client.query.mockRejectedValue(new Error('socket hang up'));
    await expect(
      store.search(USER, [0.1], { limit: 1 }),
    ).rejects.toBeInstanceOf(VectorStoreUnavailableError);
  });
});
