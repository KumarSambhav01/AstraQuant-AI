const generateContent = jest.fn();
const embedContent = jest.fn();

jest.mock('@astraquant/shared-config', () => ({
  env: {
    GEMINI_API_KEY: 'test-key',
    GEMINI_MODEL: 'primary-model',
    GEMINI_FALLBACK_MODEL: 'fallback-model',
    GEMINI_EMBEDDING_MODEL: 'embedding-model',
  },
}));

jest.mock('@google/genai', () => {
  class ApiError extends Error {
    constructor(readonly status: number) {
      super(`status ${status}`);
    }
  }

  return {
    ApiError,
    FunctionCallingConfigMode: { AUTO: 'AUTO', NONE: 'NONE' },
    GoogleGenAI: class {
      models = { generateContent, embedContent };
    },
  };
});

import { ApiError } from '@google/genai';

import {
  EMBEDDING_DIMENSIONS,
  GEMINI_RETRY,
  GeminiClient,
} from './gemini.client';
import { GeminiError } from './gemini.errors';

const apiError = (status: number) =>
  new (ApiError as unknown as new (status: number) => Error)(status);

const ok = { candidates: [], functionCalls: undefined, text: 'Answer' };

function request(signal = new AbortController().signal) {
  return {
    model: 'primary-model',
    systemInstruction: 'rules',
    contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
    functionDeclarations: [],
    allowTools: true,
    signal,
  };
}

describe('GeminiClient', () => {
  beforeEach(() => {
    generateContent.mockReset();
    jest.useFakeTimers();
  });

  afterEach(() => jest.useRealTimers());

  /** Runs a promise while letting the retry wait elapse. */
  async function settle<T>(promise: Promise<T>): Promise<T> {
    const result = promise.then(
      (value) => ({ value }),
      (error: unknown) => ({ error }),
    );

    await jest.advanceTimersByTimeAsync(GEMINI_RETRY.DELAY_MS);
    const outcome = await result;

    if ('error' in outcome) throw outcome.error;

    return outcome.value;
  }

  it('retries a 503 once after a short wait', async () => {
    generateContent
      .mockRejectedValueOnce(apiError(503))
      .mockResolvedValueOnce(ok);

    const result = await settle(new GeminiClient().generateTurn(request()));

    expect(result.text).toBe('Answer');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('retries a call that times out', async () => {
    generateContent
      .mockImplementationOnce(
        ({ config }: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_, reject) =>
            config.abortSignal.addEventListener('abort', () =>
              reject(new Error('aborted')),
            ),
          ),
      )
      .mockResolvedValueOnce(ok);

    const promise = new GeminiClient().generateTurn(request());

    await jest.advanceTimersByTimeAsync(GEMINI_RETRY.CALL_TIMEOUT_MS);
    const result = await settle(promise);

    expect(result.text).toBe('Answer');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('gives up after one retry with a retryable error', async () => {
    generateContent.mockRejectedValue(apiError(503));

    await expect(
      settle(new GeminiClient().generateTurn(request())),
    ).rejects.toMatchObject({ kind: 'unavailable', retryable: true });
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it.each([400, 401, 403, 404])('never retries %i', async (status) => {
    generateContent.mockRejectedValue(apiError(status));

    await expect(
      new GeminiClient().generateTurn(request()),
    ).rejects.toMatchObject({ kind: 'failed', retryable: false });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('does not retry 429', async () => {
    generateContent.mockRejectedValue(apiError(429));

    await expect(
      new GeminiClient().generateTurn(request()),
    ).rejects.toMatchObject({ kind: 'rate_limited' });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('does not retry once the overall deadline has passed', async () => {
    const deadline = new AbortController();

    generateContent.mockImplementationOnce(() => {
      deadline.abort();

      return Promise.reject(new Error('aborted'));
    });

    await expect(
      new GeminiClient().generateTurn(request(deadline.signal)),
    ).rejects.toMatchObject({ kind: 'timeout', retryable: false });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  describe('withModelFallback', () => {
    const signal = new AbortController().signal;

    it('reruns the whole job on the fallback model after a retryable failure', async () => {
      const job = jest
        .fn<Promise<string>, [string]>()
        .mockRejectedValueOnce(
          new GeminiError('unavailable', 'busy', 503, true),
        )
        .mockResolvedValueOnce('done');

      await expect(
        new GeminiClient().withModelFallback(job, signal),
      ).resolves.toBe('done');
      expect(job.mock.calls).toEqual([['primary-model'], ['fallback-model']]);
    });

    it.each([
      new GeminiError('failed', 'bad request', 400),
      new GeminiError('rate_limited', 'quota', 429),
      new GeminiError('timeout', 'deadline'),
    ])('keeps the primary model for %p', async (error) => {
      const job = jest.fn<Promise<string>, [string]>().mockRejectedValue(error);

      await expect(
        new GeminiClient().withModelFallback(job, signal),
      ).rejects.toBe(error);
      expect(job).toHaveBeenCalledTimes(1);
    });
  });

  describe('embed', () => {
    const values = () => Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0);

    beforeEach(() => embedContent.mockReset());

    it('sends each text as its own content at 768 dimensions', async () => {
      embedContent.mockResolvedValue({
        embeddings: [{ values: values() }, { values: values() }],
      });

      const vectors = await new GeminiClient().embed(['a', 'b']);

      expect(vectors).toHaveLength(2);
      expect(embedContent).toHaveBeenCalledWith({
        model: 'embedding-model',
        contents: [
          { role: 'user', parts: [{ text: 'a' }] },
          { role: 'user', parts: [{ text: 'b' }] },
        ],
        config: expect.objectContaining({
          outputDimensionality: EMBEDDING_DIMENSIONS,
        }) as unknown,
      });
    });

    it('rejects an aggregated (single) embedding for several texts', async () => {
      embedContent.mockResolvedValue({ embeddings: [{ values: values() }] });

      await expect(new GeminiClient().embed(['a', 'b'])).rejects.toMatchObject({
        kind: 'failed',
      });
    });

    it('maps 429 to rate_limited without retrying', async () => {
      embedContent.mockRejectedValue(apiError(429));

      await expect(new GeminiClient().embed(['a'])).rejects.toMatchObject({
        kind: 'rate_limited',
      });
      expect(embedContent).toHaveBeenCalledTimes(1);
    });
  });
});
