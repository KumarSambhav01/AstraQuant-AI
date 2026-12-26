const mockEnv: { VECTOR_PROVIDER?: string } = {};

jest.mock('@astraquant/shared-config', () => ({ env: mockEnv }));
jest.mock('./atlas-vector-store', () => ({ AtlasVectorStore: class {} }));
jest.mock('./qdrant-vector-store', () => ({ QdrantVectorStore: class {} }));

import { VectorStoreService } from './vector-store.service';

function fakeProvider(name: string, configured = true) {
  return {
    name,
    isConfigured: jest.fn(() => configured),
    init: jest.fn(() => Promise.resolve()),
    assertAvailable: jest.fn(() => Promise.resolve()),
    upsertChunks: jest.fn(() => Promise.resolve()),
    search: jest.fn(() => Promise.resolve([])),
    countSearchable: jest.fn(() => Promise.resolve(0)),
    deleteDocument: jest.fn(() => Promise.resolve()),
  };
}

function setup(provider?: string, qdrantConfigured = false) {
  mockEnv.VECTOR_PROVIDER = provider;
  const atlas = fakeProvider('atlas');
  const qdrant = fakeProvider('qdrant', qdrantConfigured);
  const service = new VectorStoreService(atlas as never, qdrant as never);

  return { service, atlas, qdrant };
}

describe('VectorStoreService', () => {
  it('uses Atlas by default and never touches Qdrant at startup', async () => {
    const ctx = setup(undefined);

    await ctx.service.onModuleInit();
    await ctx.service.search('u1', [1], { limit: 3 });

    expect(ctx.service.provider).toBe('atlas');
    expect(ctx.atlas.init).toHaveBeenCalled();
    expect(ctx.atlas.search).toHaveBeenCalledWith('u1', [1], { limit: 3 });
    expect(ctx.qdrant.init).not.toHaveBeenCalled();
  });

  it('routes every call to Qdrant when it is selected', async () => {
    const ctx = setup('qdrant', true);

    await ctx.service.deleteDocument('u1', 'd1');
    await ctx.service.countSearchable('u1', 'd1', [1], 2);

    expect(ctx.qdrant.deleteDocument).toHaveBeenCalledWith('u1', 'd1');
    expect(ctx.qdrant.countSearchable).toHaveBeenCalledWith('u1', 'd1', [1], 2);
    expect(ctx.atlas.deleteDocument).not.toHaveBeenCalled();
  });

  it('cleans up the other provider only when it is configured, ignoring failures', async () => {
    const ctx = setup('atlas', false);

    await ctx.service.deleteFromProvider('qdrant', 'u1', 'd1');
    expect(ctx.qdrant.deleteDocument).not.toHaveBeenCalled();

    const withQdrant = setup('atlas', true);

    withQdrant.qdrant.deleteDocument.mockRejectedValue(new Error('down'));
    await expect(
      withQdrant.service.deleteFromProvider('qdrant', 'u1', 'd1'),
    ).resolves.toBeUndefined();
    expect(withQdrant.qdrant.deleteDocument).toHaveBeenCalledWith('u1', 'd1');
  });
});
