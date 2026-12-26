import { HttpException } from '@nestjs/common';
import { Types } from 'mongoose';

jest.mock('../../infrastructure/ai', () => ({ GeminiClient: class {} }));
jest.mock('../../infrastructure/vector', () => ({
  VectorStoreService: class {},
}));
jest.mock('./documents.service', () => ({
  parseDocumentId: (id: string) => {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      const { NotFoundException } =
        jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');

      throw new NotFoundException('Document not found');
    }

    return new Types.ObjectId(id);
  },
}));

import { DocumentSearchService } from './document-search.service';
import { DOCUMENT_FAILURE, DocumentStatus } from './documents.constants';

const USER_ID = new Types.ObjectId().toString();
const OTHER_USER_ID = new Types.ObjectId().toString();

const chain = <T>(value: T) => {
  const query = {
    select: () => query,
    lean: () => query,
    exec: () => Promise.resolve(value),
  };

  return query;
};

function setup() {
  const mine = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(USER_ID),
    fileName: 'mine.pdf',
    status: DocumentStatus.READY,
  };
  const pending = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(USER_ID),
    fileName: 'pending.pdf',
    status: DocumentStatus.PROCESSING,
  };
  const theirs = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(OTHER_USER_ID),
    fileName: 'theirs.pdf',
    status: DocumentStatus.READY,
  };
  // Indexed in Atlas while the server now uses Qdrant: must be skipped.
  const otherStore = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(USER_ID),
    fileName: 'other-store.pdf',
    status: DocumentStatus.READY,
    vectorProvider: 'atlas',
  };
  const all = [mine, pending, theirs, otherStore];
  const matches = (
    doc: Record<string, unknown>,
    filter: Record<string, unknown>,
  ) =>
    Object.entries(filter).every(
      ([key, value]) => String(doc[key]) === String(value),
    );

  const documentModel = {
    findOne: jest.fn((filter: Record<string, unknown>) =>
      chain(all.find((doc) => matches(doc, filter)) ?? null),
    ),
    find: jest.fn((filter: Record<string, unknown>) =>
      chain(all.filter((doc) => matches(doc, filter))),
    ),
  };
  const gemini = { embed: jest.fn(() => Promise.resolve([[0.1, 0.2]])) };
  const vectorStore = {
    // Documents without vectorProvider (mine, theirs) count as Qdrant.
    provider: 'qdrant' as const,
    search: jest.fn(() =>
      Promise.resolve([
        {
          userId: USER_ID,
          documentId: mine._id.toString(),
          fileName: 'mine.pdf',
          page: 4,
          chunkIndex: 7,
          text: 'Revenue was $10M.',
          score: 0.81234,
        },
        {
          // Stale vector of a document that is no longer ready.
          userId: USER_ID,
          documentId: new Types.ObjectId().toString(),
          fileName: 'deleted.pdf',
          page: 1,
          chunkIndex: 0,
          text: 'old',
          score: 0.7,
        },
      ]),
    ),
  };
  const service = new DocumentSearchService(
    documentModel as never,
    gemini as never,
    vectorStore as never,
  );

  return { service, gemini, vectorStore, mine, pending, theirs, otherStore };
}

async function statusOf(promise: Promise<unknown>): Promise<number> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) return error.getStatus();
    throw error;
  }
  throw new Error('Expected the call to fail');
}

describe('DocumentSearchService', () => {
  it('embeds the query in the question-answering format and searches as the user', async () => {
    const ctx = setup();
    const result = await ctx.service.search(USER_ID, 'What was revenue?');

    expect(ctx.gemini.embed).toHaveBeenCalledWith(
      ['task: question answering | query: What was revenue?'],
      undefined,
    );
    expect(ctx.vectorStore.search).toHaveBeenCalledWith(USER_ID, [0.1, 0.2], {
      documentId: undefined,
      limit: 6,
    });
    expect(result).toEqual({
      searchedDocuments: 1,
      passages: [
        {
          documentId: ctx.mine._id.toString(),
          fileName: 'mine.pdf',
          page: 4,
          text: 'Revenue was $10M.',
          score: 0.812,
        },
      ],
    });
  });

  it('limits the search to one owned document', async () => {
    const ctx = setup();

    await ctx.service.search(USER_ID, 'q', {
      documentId: ctx.mine._id.toString(),
    });

    expect(ctx.vectorStore.search).toHaveBeenCalledWith(
      USER_ID,
      expect.any(Array),
      {
        documentId: ctx.mine._id.toString(),
        limit: 6,
      },
    );
  });

  it("never searches another user's document (404) or one not ready (400)", async () => {
    const ctx = setup();

    await expect(
      statusOf(
        ctx.service.search(USER_ID, 'q', {
          documentId: ctx.theirs._id.toString(),
        }),
      ),
    ).resolves.toBe(404);
    await expect(
      statusOf(
        ctx.service.search(USER_ID, 'q', {
          documentId: ctx.pending._id.toString(),
        }),
      ),
    ).resolves.toBe(400);
    expect(ctx.gemini.embed).not.toHaveBeenCalled();
    expect(ctx.vectorStore.search).not.toHaveBeenCalled();
  });

  it('never searches a document indexed by the other vector store ("Please upload again")', async () => {
    const ctx = setup();
    const scoped = ctx.service.search(USER_ID, 'q', {
      documentId: ctx.otherStore._id.toString(),
    });

    await expect(scoped).rejects.toMatchObject({
      message: DOCUMENT_FAILURE.OTHER_PROVIDER,
    });
    expect(ctx.vectorStore.search).not.toHaveBeenCalled();

    // Unscoped: it is not counted as a searchable document either.
    await expect(ctx.service.search(USER_ID, 'q')).resolves.toMatchObject({
      searchedDocuments: 1,
    });
  });

  it('skips Gemini and Qdrant when the user has no ready documents', async () => {
    const ctx = setup();
    const lonelyUser = new Types.ObjectId().toString();

    await expect(ctx.service.search(lonelyUser, 'q')).resolves.toEqual({
      searchedDocuments: 0,
      passages: [],
    });
    expect(ctx.gemini.embed).not.toHaveBeenCalled();
  });
});
