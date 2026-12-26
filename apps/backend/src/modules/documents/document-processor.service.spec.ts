import { Types } from 'mongoose';

jest.mock('./pdf-text', () => ({
  ...jest.requireActual<typeof import('./pdf-text')>('./pdf-text'),
  extractPdfText: jest.fn(),
}));
jest.mock('../../infrastructure/ai', () => ({
  GeminiClient: class {},
  ...jest.requireActual<typeof import('../../infrastructure/ai/gemini.errors')>(
    '../../infrastructure/ai/gemini.errors',
  ),
}));
jest.mock('../../infrastructure/vector', () =>
  jest.requireActual<
    typeof import('../../infrastructure/vector/vector-store.errors')
  >('../../infrastructure/vector/vector-store.errors'),
);

import { GeminiError } from '../../infrastructure/ai/gemini.errors';
import { VectorStoreUnavailableError } from '../../infrastructure/vector/vector-store.errors';

import { DocumentProcessorService } from './document-processor.service';
import {
  DOCUMENT_FAILURE,
  DOCUMENT_LIMITS,
  DocumentStatus,
} from './documents.constants';
import { DocumentProcessingError, extractPdfText } from './pdf-text';

const extract = extractPdfText as jest.MockedFunction<typeof extractPdfText>;
const USER_ID = new Types.ObjectId().toString();
const DOC_ID = new Types.ObjectId().toString();
const vector = () => Array.from({ length: 768 }, () => 0.01);

function setup() {
  const exec = (value: unknown) => ({ exec: () => Promise.resolve(value) });
  const documentModel = {
    findOneAndUpdate: jest.fn(() => exec({ _id: DOC_ID })),
    updateOne: jest.fn(() => exec({ modifiedCount: 1 })),
  };
  const gemini = {
    embed: jest.fn((texts: string[]) => Promise.resolve(texts.map(vector))),
  };
  const vectorStore = {
    upsertChunks: jest.fn(() => Promise.resolve()),
    deleteDocument: jest.fn(() => Promise.resolve()),
    // Everything stored is searchable at once unless a test says otherwise.
    countSearchable: jest.fn(
      (_u: string, _d: string, _p: number[], limit: number) =>
        Promise.resolve(limit),
    ),
  };
  const processor = new DocumentProcessorService(
    documentModel as never,
    gemini as never,
    vectorStore as never,
  );
  const sleep = jest.spyOn(processor, 'sleep').mockResolvedValue();
  const job = {
    documentId: DOC_ID,
    userId: USER_ID,
    fileName: 'report.pdf',
    buffer: Buffer.from('%PDF-1.7'),
  };

  return { processor, documentModel, gemini, vectorStore, sleep, job };
}

const pages = (...texts: string[]) => ({
  pageCount: texts.length,
  pages: texts.map((text, i) => ({ page: i + 1, text })),
});

function failedReason(
  documentModel: ReturnType<typeof setup>['documentModel'],
) {
  const calls = documentModel.updateOne.mock.calls as unknown as [
    unknown,
    { $set: { status: string; failureReason: string } },
  ][];
  const [, update] = calls[0];

  expect(update.$set.status).toBe(DocumentStatus.FAILED);

  return update.$set.failureReason;
}

describe('DocumentProcessorService', () => {
  beforeEach(() => extract.mockReset());

  it('embeds chunks in the document format and stores them under the owner', async () => {
    const ctx = setup();

    extract.mockResolvedValue(
      pages('Revenue grew 12 percent in 2025.', 'Risks include supply chains.'),
    );
    await ctx.processor.process(ctx.job);

    expect(ctx.gemini.embed).toHaveBeenCalledWith([
      'title: report.pdf | text: Revenue grew 12 percent in 2025.',
      'title: report.pdf | text: Risks include supply chains.',
    ]);
    expect(ctx.vectorStore.upsertChunks).toHaveBeenCalledWith([
      expect.objectContaining({
        payload: {
          userId: USER_ID,
          documentId: DOC_ID,
          fileName: 'report.pdf',
          page: 1,
          chunkIndex: 0,
          text: 'Revenue grew 12 percent in 2025.',
        },
      }),
      expect.objectContaining({
        payload: expect.objectContaining({ page: 2, chunkIndex: 1 }) as unknown,
      }),
    ]);
    expect(ctx.documentModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        _id: new Types.ObjectId(DOC_ID),
        userId: new Types.ObjectId(USER_ID),
        status: DocumentStatus.PROCESSING,
      },
      {
        $set: expect.objectContaining({
          status: DocumentStatus.READY,
          pageCount: 2,
          chunkCount: 2,
        }) as unknown,
      },
    );
  });

  it('marks the document ready only once search finds all its chunks', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('First chunk text for this test.', 'Second chunk text for this test.'));
    ctx.vectorStore.countSearchable
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1);
    await ctx.processor.process(ctx.job);

    expect(ctx.vectorStore.countSearchable).toHaveBeenCalledTimes(3);
    expect(ctx.vectorStore.countSearchable).toHaveBeenCalledWith(
      USER_ID,
      DOC_ID,
      vector(),
      2,
    );
    expect(ctx.sleep).toHaveBeenCalledTimes(2);
    expect(ctx.sleep).toHaveBeenCalledWith(DOCUMENT_LIMITS.SEARCHABLE_POLL_MS);
    expect(ctx.documentModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
  });

  it('fails and removes the chunks when the index does not catch up in time', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('Some text that never shows up.'));
    ctx.vectorStore.countSearchable.mockResolvedValue(0);
    await ctx.processor.process(ctx.job);

    expect(ctx.vectorStore.countSearchable).toHaveBeenCalledTimes(
      DOCUMENT_LIMITS.SEARCHABLE_MAX_CHECKS,
    );
    expect(failedReason(ctx.documentModel)).toBe(
      DOCUMENT_FAILURE.INDEX_TIMEOUT,
    );
    expect(ctx.documentModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(ctx.vectorStore.deleteDocument).toHaveBeenCalledWith(
      USER_ID,
      DOC_ID,
    );
  });

  it('fails a scanned PDF with no text, without calling Gemini', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('', '  '));
    await ctx.processor.process(ctx.job);

    expect(failedReason(ctx.documentModel)).toBe(DOCUMENT_FAILURE.NO_TEXT);
    expect(ctx.gemini.embed).not.toHaveBeenCalled();
  });

  it('keeps the extraction reason (too many pages, unreadable)', async () => {
    const ctx = setup();

    extract.mockRejectedValue(
      new DocumentProcessingError(DOCUMENT_FAILURE.TOO_MANY_PAGES),
    );
    await ctx.processor.process(ctx.job);

    expect(failedReason(ctx.documentModel)).toBe(
      DOCUMENT_FAILURE.TOO_MANY_PAGES,
    );
  });

  it('rejects more than the chunk limit', async () => {
    const ctx = setup();
    const longPage = Array.from({ length: 80_000 }, (_, i) => `w${i}`).join(
      ' ',
    );

    extract.mockResolvedValue(pages(longPage));
    await ctx.processor.process(ctx.job);

    expect(failedReason(ctx.documentModel)).toBe(
      DOCUMENT_FAILURE.TOO_MANY_CHUNKS,
    );
    expect(ctx.gemini.embed).not.toHaveBeenCalled();
  });

  it('backs off exponentially on Gemini 429 and then succeeds', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('Enough text to make a chunk.'));
    ctx.gemini.embed
      .mockRejectedValueOnce(new GeminiError('rate_limited', 'quota', 429))
      .mockRejectedValueOnce(new GeminiError('rate_limited', 'quota', 429));
    await ctx.processor.process(ctx.job);

    expect(ctx.sleep.mock.calls).toEqual([
      [DOCUMENT_LIMITS.RATE_LIMIT_BACKOFF_MS[0]],
      [DOCUMENT_LIMITS.RATE_LIMIT_BACKOFF_MS[1]],
    ]);
    expect(ctx.documentModel.findOneAndUpdate).toHaveBeenCalled();
    expect(ctx.documentModel.updateOne).not.toHaveBeenCalled();
  });

  it('fails with a rate-limit reason once the backoff is used up, and removes partial vectors', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('Enough text to make a chunk.'));
    ctx.gemini.embed.mockRejectedValue(
      new GeminiError('rate_limited', 'quota', 429),
    );
    await ctx.processor.process(ctx.job);

    expect(ctx.sleep).toHaveBeenCalledTimes(
      DOCUMENT_LIMITS.RATE_LIMIT_BACKOFF_MS.length,
    );
    expect(failedReason(ctx.documentModel)).toBe(DOCUMENT_FAILURE.RATE_LIMITED);
    expect(ctx.vectorStore.deleteDocument).toHaveBeenCalledWith(
      USER_ID,
      DOC_ID,
    );
  });

  it('reports a Qdrant outage as a store failure', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('Enough text to make a chunk.'));
    ctx.vectorStore.upsertChunks.mockRejectedValue(
      new VectorStoreUnavailableError(),
    );
    await ctx.processor.process(ctx.job);

    expect(failedReason(ctx.documentModel)).toBe(
      DOCUMENT_FAILURE.STORE_UNAVAILABLE,
    );
  });

  it('removes the vectors when the document was deleted while indexing', async () => {
    const ctx = setup();

    extract.mockResolvedValue(pages('Enough text to make a chunk.'));
    ctx.documentModel.findOneAndUpdate.mockReturnValue({
      exec: () => Promise.resolve(null),
    });
    await ctx.processor.process(ctx.job);

    expect(ctx.vectorStore.deleteDocument).toHaveBeenCalledWith(
      USER_ID,
      DOC_ID,
    );
  });
});
