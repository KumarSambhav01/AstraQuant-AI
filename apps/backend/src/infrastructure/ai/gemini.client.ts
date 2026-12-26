import { Injectable, Logger } from '@nestjs/common';
import {
  ApiError,
  FunctionCallingConfigMode,
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
} from '@google/genai';

import { env } from '@astraquant/shared-config';

import { GeminiError } from './gemini.errors';

export const GEMINI_RETRY = {
  /** Wait before the one retry of a busy (503) or timed-out call. */
  DELAY_MS: 1_000,
  /** Longest single generateContent call; the caller's deadline still wins. */
  CALL_TIMEOUT_MS: 20_000,
  /** Longest single embedContent call. */
  EMBED_TIMEOUT_MS: 30_000,
} as const;

/** Vector size requested from the embedding model (and by the vector index). */
export const EMBEDDING_DIMENSIONS = 768;

export interface GeminiTurnRequest {
  model: string;
  systemInstruction: string;
  contents: Content[];
  functionDeclarations: FunctionDeclaration[];
  /** false forces a text answer (no more tool calls). */
  allowTools: boolean;
  /** Overall deadline. Once aborted nothing is retried. */
  signal: AbortSignal;
}

export interface GeminiTurnResult {
  /** The model's content, passed back verbatim (keeps thought signatures). */
  content: Content | null;
  functionCalls: FunctionCall[];
  text: string;
}

const deadlineError = () =>
  new GeminiError('timeout', 'Gemini request deadline reached');

/** Resolves after `ms`, or rejects as soon as the deadline aborts. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(deadlineError());

    const onAbort = () => {
      clearTimeout(timer);
      reject(deadlineError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Wrapper over the official @google/genai SDK. The client is created lazily,
 * and only when GEMINI_API_KEY is set. A busy (503) or timed-out call is
 * retried once; if the model is still unavailable, `withModelFallback` reruns
 * the caller's whole job on GEMINI_FALLBACK_MODEL.
 */
@Injectable()
export class GeminiClient {
  private readonly logger = new Logger(GeminiClient.name);
  private readonly apiKey = env.GEMINI_API_KEY?.trim() || undefined;
  private client: GoogleGenAI | null = null;

  readonly model = env.GEMINI_MODEL;
  readonly fallbackModel = env.GEMINI_FALLBACK_MODEL;
  readonly embeddingModel = env.GEMINI_EMBEDDING_MODEL;

  isConfigured(): boolean {
    return this.apiKey !== undefined;
  }

  /**
   * Runs `job` with the primary model. If it fails with a retryable error
   * (still busy after the retry), runs it again from scratch with the
   * fallback model, so no partial tool-call history is reused.
   */
  async withModelFallback<T>(
    job: (model: string) => Promise<T>,
    signal: AbortSignal,
  ): Promise<T> {
    try {
      return await job(this.model);
    } catch (error) {
      if (
        !(error instanceof GeminiError) ||
        !error.retryable ||
        signal.aborted ||
        this.fallbackModel === this.model
      ) {
        throw error;
      }

      this.logger.warn(
        `${this.model} unavailable (${error.kind}); restarting on ${this.fallbackModel}`,
      );

      return job(this.fallbackModel);
    }
  }

  /** One model turn; a 503 or call timeout is retried once after a short wait. */
  async generateTurn(request: GeminiTurnRequest): Promise<GeminiTurnResult> {
    try {
      return await this.callOnce(request);
    } catch (error) {
      if (!(error instanceof GeminiError) || !error.retryable) throw error;

      await wait(GEMINI_RETRY.DELAY_MS, request.signal);

      return this.callOnce(request);
    }
  }

  /**
   * One embedding per text, in order, at EMBEDDING_DIMENSIONS. Each text is
   * its own Content: a plain string list would be merged into one vector by
   * gemini-embedding-2. Callers add the task/title prefixes the model expects.
   * Never retried here: the caller decides (e.g. backing off on 429).
   */
  async embed(texts: string[], signal?: AbortSignal): Promise<number[][]> {
    if (texts.length === 0) return [];

    const client = this.getClient();
    const callTimeout = new AbortController();
    const timer = setTimeout(
      () => callTimeout.abort(),
      GEMINI_RETRY.EMBED_TIMEOUT_MS,
    );
    const deadline = signal ?? new AbortController().signal;

    try {
      const response = await client.models.embedContent({
        model: this.embeddingModel,
        contents: texts.map((text) => ({ role: 'user', parts: [{ text }] })),
        config: {
          outputDimensionality: EMBEDDING_DIMENSIONS,
          abortSignal: AbortSignal.any([deadline, callTimeout.signal]),
        },
      });
      const vectors = (response.embeddings ?? []).map((e) => e.values ?? []);

      if (
        vectors.length !== texts.length ||
        vectors.some((v) => v.length !== EMBEDDING_DIMENSIONS)
      ) {
        throw new GeminiError(
          'failed',
          `Embedding model returned ${vectors.length} vectors for ${texts.length} texts`,
        );
      }

      return vectors;
    } catch (error) {
      if (error instanceof GeminiError) throw error;
      throw this.toGeminiError(
        error,
        this.embeddingModel,
        deadline,
        callTimeout.signal,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private async callOnce(
    request: GeminiTurnRequest,
  ): Promise<GeminiTurnResult> {
    const client = this.getClient();

    if (request.signal.aborted) throw deadlineError();

    const callTimeout = new AbortController();
    const timer = setTimeout(
      () => callTimeout.abort(),
      GEMINI_RETRY.CALL_TIMEOUT_MS,
    );
    const signal = AbortSignal.any([request.signal, callTimeout.signal]);

    try {
      const response = await client.models.generateContent({
        model: request.model,
        contents: request.contents,
        config: {
          systemInstruction: request.systemInstruction,
          // No declarations = plain text generation (no tools block at all).
          ...(request.functionDeclarations.length > 0 && {
            tools: [{ functionDeclarations: request.functionDeclarations }],
            toolConfig: {
              functionCallingConfig: {
                mode: request.allowTools
                  ? FunctionCallingConfigMode.AUTO
                  : FunctionCallingConfigMode.NONE,
              },
            },
          }),
          temperature: 0.3,
          abortSignal: signal,
        },
      });

      return {
        content: response.candidates?.[0]?.content ?? null,
        functionCalls: response.functionCalls ?? [],
        text: response.text?.trim() ?? '',
      };
    } catch (error) {
      throw this.toGeminiError(
        error,
        request.model,
        request.signal,
        callTimeout.signal,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private getClient(): GoogleGenAI {
    if (!this.apiKey) {
      throw new GeminiError('not_configured', 'Gemini API key is not set');
    }

    // The SDK's own retries are off: retries are decided here, within the deadline.
    this.client ??= new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: { retryOptions: { attempts: 1 } },
    });

    return this.client;
  }

  private toGeminiError(
    error: unknown,
    model: string,
    deadline: AbortSignal,
    callTimeout: AbortSignal,
  ): GeminiError {
    if (deadline.aborted) {
      return deadlineError();
    }

    if (callTimeout.aborted) {
      this.logger.warn(`${model} call timed out`);

      return new GeminiError(
        'timeout',
        'Gemini call timed out',
        undefined,
        true,
      );
    }

    if (error instanceof ApiError) {
      this.logger.warn(`${model} API error ${error.status}: ${error.message}`);

      if (error.status === 429) {
        return new GeminiError('rate_limited', 'Gemini rate limit', 429);
      }

      if (error.status === 503) {
        return new GeminiError('unavailable', 'Gemini model busy', 503, true);
      }

      if (error.status >= 500) {
        return new GeminiError(
          'unavailable',
          'Gemini unavailable',
          error.status,
        );
      }

      // 400, 401, 403, 404 and other client errors: retrying won't help.
      return new GeminiError(
        'failed',
        'Gemini rejected the request',
        error.status,
      );
    }

    // Network failures (DNS, reset, fetch failed) mean the service is unreachable.
    this.logger.warn(
      `${model} request failed: ${error instanceof Error ? error.message : String(error)}`,
    );

    return new GeminiError('unavailable', 'Gemini unreachable');
  }
}
