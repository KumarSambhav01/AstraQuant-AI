import { createHash } from 'node:crypto';

import { HttpException } from '@nestjs/common';
import { Types } from 'mongoose';

jest.mock('../../infrastructure/ai', () => ({ GeminiClient: class {} }));
jest.mock('../../infrastructure/vector', () =>
  jest.requireActual<
    typeof import('../../infrastructure/vector/vector-store.errors')
  >('../../infrastructure/vector/vector-store.errors'),
);
jest.mock('./document-processor.service', () => ({
  DocumentProcessorService: class {},
}));

import { VectorStoreUnavailableError } from '../../infrastructure/vector/vector-store.errors';

import {
  DOCUMENT_FAILURE,
  DOCUMENT_LIMITS,
  DocumentStatus,
} from './documents.constants';
import { DocumentsService } from './documents.service';

const USER_ID = new Types.ObjectId().toString();
const OTHER_USER_ID = new Types.ObjectId().toString();
const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');

const chain = <T>(value: T) => {
  const query = {
    select: () => query,
    sort: () => query,
    lean: () => query,
    exec: () => Promise.resolve(value),
  };

  return query;
};

type Doc = Record<string, unknown> & {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
};

function setup(
  options: { geminiConfigured?: boolean; qdrantConfigured?: boolean } = {},
) {
  const docs = new Map<string, Doc>();
  const matches = (doc: Doc, filter: Record<string, unknown>) =>
    Object.entries(filter).every(
      ([key, value]) => String(doc[key]) === String(value),
    );
  const find = (filter: Record<string, unknown>) =>
    [...docs.values()].filter((doc) => matches(doc, filter));

  const documentModel = {
    findOne: jest.fn((filter: Record<string, unknown>) =>
      chain(find(filter)[0] ?? null),
    ),
    find: jest.fn((filter: Record<string, unknown>) => chain(find(filter))),
    countDocuments: jest.fn((filter: Record<string, unknown>) =>
      Promise.resolve(find(filter).length),
    ),
    create: jest.fn((input: Record<string, unknown>) => {
      const doc = {
        _id: new Types.ObjectId(),
        failureReason: null,
        pageCount: null,
        chunkCount: null,
        processedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...input,
      } as unknown as Doc;

      docs.set(doc._id.toString(), doc);

      return Promise.resolve({ _id: doc._id, toObject: () => doc });
    }),
    deleteOne: jest.fn((filter: Record<string, unknown>) => {
      const [doc] = find(filter);

      if (doc) docs.delete(doc._id.toString());

      return chain({ deletedCount: doc ? 1 : 0 });
    }),
    updateMany: jest.fn(() => chain({ modifiedCount: 2 })),
  };
  const processor = { enqueue: jest.fn() };
  const vectorStore = {
    provider: 'atlas' as const,
    isConfigured: jest.fn(() => options.qdrantConfigured ?? true),
    assertAvailable: jest.fn(() => Promise.resolve()),
    deleteDocument: jest.fn(() => Promise.resolve()),
    deleteFromProvider: jest.fn(() => Promise.resolve()),
  };
  const gemini = {
    isConfigured: jest.fn(() => options.geminiConfigured ?? true),
  };
  const service = new DocumentsService(
    documentModel as never,
    processor as never,
    vectorStore as never,
    gemini as never,
  );

  return { service, documentModel, processor, vectorStore, docs };
}

const file = (
  overrides: Partial<{
    originalname: string;
    buffer: Buffer;
    size: number;
  }> = {},
) => {
  const buffer = overrides.buffer ?? PDF;

  return {
    originalname: 'Annual Report.pdf',
    buffer,
    size: buffer.length,
    ...overrides,
  };
};

async function statusOf(promise: Promise<unknown>): Promise<number> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) return error.getStatus();
    throw error;
  }
  throw new Error('Expected the call to fail');
}

describe('DocumentsService', () => {
  describe('upload', () => {
    it('stores the document as processing, queues it and returns at once', async () => {
      const ctx = setup();
      const result = await ctx.service.upload(USER_ID, file());

      expect(result).toMatchObject({
        fileName: 'Annual Report.pdf',
        status: DocumentStatus.PROCESSING,
        failureReason: null,
      });
      expect(ctx.processor.enqueue).toHaveBeenCalledWith({
        documentId: result.id,
        userId: USER_ID,
        fileName: 'Annual Report.pdf',
        buffer: PDF,
      });
    });

    it('checks the file signature, not just the name', async () => {
      const ctx = setup();

      await expect(
        statusOf(
          ctx.service.upload(
            USER_ID,
            file({ buffer: Buffer.from('MZ fake.exe') }),
          ),
        ),
      ).resolves.toBe(400);
      await expect(
        statusOf(
          ctx.service.upload(USER_ID, file({ originalname: 'notes.txt' })),
        ),
      ).resolves.toBe(400);
      await expect(
        statusOf(ctx.service.upload(USER_ID, undefined)),
      ).resolves.toBe(400);
      expect(ctx.processor.enqueue).not.toHaveBeenCalled();
    });

    it('rejects files over 10 MB', async () => {
      const ctx = setup();

      await expect(
        statusOf(
          ctx.service.upload(
            USER_ID,
            file({ size: DOCUMENT_LIMITS.MAX_FILE_BYTES + 1 }),
          ),
        ),
      ).resolves.toBe(413);
    });

    it('returns 409 for the same file twice, but lets another user upload it', async () => {
      const ctx = setup();

      await ctx.service.upload(USER_ID, file());
      await expect(
        statusOf(
          ctx.service.upload(USER_ID, file({ originalname: 'copy.pdf' })),
        ),
      ).resolves.toBe(409);
      await expect(
        ctx.service.upload(OTHER_USER_ID, file()),
      ).resolves.toMatchObject({
        status: DocumentStatus.PROCESSING,
      });
    });

    it('returns 503 when Qdrant is unreachable, before storing anything', async () => {
      const ctx = setup();

      ctx.vectorStore.assertAvailable.mockRejectedValue(
        new VectorStoreUnavailableError(),
      );

      await expect(statusOf(ctx.service.upload(USER_ID, file()))).resolves.toBe(
        503,
      );
      expect(ctx.documentModel.create).not.toHaveBeenCalled();
    });

    it.each([{ geminiConfigured: false }, { qdrantConfigured: false }])(
      'returns 503 on every route when not configured (%p)',
      async (options) => {
        const ctx = setup(options);

        await expect(
          statusOf(ctx.service.upload(USER_ID, file())),
        ).resolves.toBe(503);
        await expect(statusOf(ctx.service.list(USER_ID))).resolves.toBe(503);
      },
    );
  });

  describe('user isolation', () => {
    it("lists only the user's documents and hides foreign ones as 404", async () => {
      const ctx = setup();
      const mine = await ctx.service.upload(USER_ID, file());
      const theirs = await ctx.service.upload(
        OTHER_USER_ID,
        file({ buffer: Buffer.from('%PDF-1.4 other') }),
      );

      expect((await ctx.service.list(USER_ID)).map((d) => d.id)).toEqual([
        mine.id,
      ]);
      await expect(ctx.service.get(USER_ID, mine.id)).resolves.toMatchObject({
        id: mine.id,
      });
      await expect(statusOf(ctx.service.get(USER_ID, theirs.id))).resolves.toBe(
        404,
      );
      await expect(
        statusOf(ctx.service.get(USER_ID, 'not-an-id')),
      ).resolves.toBe(404);
      await expect(
        statusOf(ctx.service.remove(USER_ID, theirs.id)),
      ).resolves.toBe(404);
      expect(ctx.vectorStore.deleteDocument).not.toHaveBeenCalled();
      expect(ctx.docs.has(theirs.id)).toBe(true);
    });
  });

  describe('remove', () => {
    it('deletes the vectors (scoped to the user) and then the document', async () => {
      const ctx = setup();
      const doc = await ctx.service.upload(USER_ID, file());

      await ctx.service.remove(USER_ID, doc.id);

      expect(ctx.vectorStore.deleteDocument).toHaveBeenCalledWith(
        USER_ID,
        doc.id,
      );
      expect(ctx.docs.has(doc.id)).toBe(false);
    });

    it('keeps the document and returns 503 when Qdrant is down', async () => {
      const ctx = setup();
      const doc = await ctx.service.upload(USER_ID, file());

      ctx.vectorStore.deleteDocument.mockRejectedValue(
        new VectorStoreUnavailableError(),
      );

      await expect(statusOf(ctx.service.remove(USER_ID, doc.id))).resolves.toBe(
        503,
      );
      expect(ctx.docs.has(doc.id)).toBe(true);
    });
  });

  describe('documents from the other vector store', () => {
    /** A ready document indexed in Qdrant before the switch to Atlas. */
    function addQdrantDoc(ctx: ReturnType<typeof setup>) {
      const doc = {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(USER_ID),
        fileName: 'Annual Report.pdf',
        sizeBytes: PDF.length,
        sha256: createHash('sha256').update(PDF).digest('hex'),
        status: DocumentStatus.READY,
        failureReason: null,
        pageCount: 3,
        chunkCount: 5,
        processedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        vectorProvider: null,
      };

      ctx.docs.set(doc._id.toString(), doc);

      return doc._id.toString();
    }

    it('records the active provider on new uploads', async () => {
      const ctx = setup();

      await ctx.service.upload(USER_ID, file());

      expect(ctx.documentModel.create).toHaveBeenCalledWith(
        expect.objectContaining({ vectorProvider: 'atlas' }),
      );
    });

    it('shows them as failed with "Please upload again" instead of ready', async () => {
      const ctx = setup();
      const id = addQdrantDoc(ctx);

      await expect(ctx.service.get(USER_ID, id)).resolves.toMatchObject({
        status: DocumentStatus.FAILED,
        failureReason: DOCUMENT_FAILURE.OTHER_PROVIDER,
      });
      expect(DOCUMENT_FAILURE.OTHER_PROVIDER).toContain('Please upload again');
    });

    it('lets the same file be uploaded again, replacing the old copy', async () => {
      const ctx = setup();
      const oldId = addQdrantDoc(ctx);

      const fresh = await ctx.service.upload(USER_ID, file());

      expect(fresh.status).toBe(DocumentStatus.PROCESSING);
      expect(ctx.docs.has(oldId)).toBe(false);
      expect(ctx.vectorStore.deleteFromProvider).toHaveBeenCalledWith(
        'qdrant',
        USER_ID,
        oldId,
      );
    });

    it('deletes them without needing the old store', async () => {
      const ctx = setup();
      const id = addQdrantDoc(ctx);

      await ctx.service.remove(USER_ID, id);

      expect(ctx.vectorStore.deleteDocument).not.toHaveBeenCalled();
      expect(ctx.vectorStore.deleteFromProvider).toHaveBeenCalledWith(
        'qdrant',
        USER_ID,
        id,
      );
      expect(ctx.docs.has(id)).toBe(false);
    });
  });

  it('marks documents stuck in processing as failed on startup', async () => {
    const ctx = setup();

    await ctx.service.onModuleInit();

    expect(ctx.documentModel.updateMany).toHaveBeenCalledWith(
      { status: DocumentStatus.PROCESSING },
      {
        $set: expect.objectContaining({
          status: DocumentStatus.FAILED,
          failureReason: DOCUMENT_FAILURE.INTERRUPTED,
        }) as unknown,
      },
    );
  });
});
