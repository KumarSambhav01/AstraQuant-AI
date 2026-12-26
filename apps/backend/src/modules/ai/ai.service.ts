import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Content, Part } from '@google/genai';
import { Model, Types } from 'mongoose';

import { CacheService } from '../../infrastructure/cache';
import { GeminiClient, GeminiError } from '../../infrastructure/ai';

import {
  AI_TOOL_DECLARATIONS,
  AiToolSource,
  AiToolsService,
} from './ai-tools.service';
import {
  AI_LIMITS,
  AiAnswerStyle,
  AiDocumentScope,
  AiMessageRole,
  AiReplyLanguage,
  type ConcreteReplyLanguage,
  AiVoiceOptions,
  DEFAULT_CONVERSATION_TITLE,
  EXPLAIN_MAX_WORDS,
  EXPLAIN_PAGES_WITH_SYMBOL,
  SPOKEN_MAX_WORDS,
  buildExplainRequest,
  buildSystemPrompt,
  describePageContext,
} from './ai.constants';
import { resolveReplyLanguage } from './ai-language';
import { enforceAiRateLimit } from './ai-rate-limit';
import { DocumentSearchService } from '../documents';

import {
  CreateConversationDto,
  ExplainPageDto,
  SendMessageDto,
  StartConversationDto,
  VoiceAskDto,
} from './dto/ai-request.dto';
import {
  AiConversationResponse,
  AiConversationSummaryResponse,
  AiExplainResponse,
  AiMessageResponse,
  AiSendMessageResponse,
  AiVoiceResponse,
} from './dto/ai-response.dto';

/** Safety net over the prompt's 120-word cap (models sometimes overshoot a little). */
const EXPLAIN_HARD_WORD_LIMIT = EXPLAIN_MAX_WORDS + 20;
const SPOKEN_HARD_WORD_LIMIT = SPOKEN_MAX_WORDS + 15;

/** Spoken answers: Markdown the model still produced is flattened to plain sentences. */
export function toPlainSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|`)/g, '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/[.!?।:;]$/.test(line) ? line : `${line}.`))
    .join(' ');
}

export function limitWords(text: string, max: number): string {
  const words = text.trim().split(/\s+/);

  return words.length <= max ? text.trim() : `${words.slice(0, max).join(' ')}…`;
}
import {
  AiConversation,
  AiConversationDocument,
  AiMessage,
} from './schemas/ai-conversation.schema';

type StoredMessage = Pick<AiMessage, 'role' | 'content' | 'sources'> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

type StoredConversation = Omit<AiConversation, 'messages'> & {
  _id: Types.ObjectId;
  messages?: StoredMessage[];
};

interface CopilotAnswer {
  text: string;
  sources: AiToolSource[];
}

/** Conversations (per user) and the Gemini tool-calling loop. */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectModel(AiConversation.name)
    private readonly conversationModel: Model<AiConversationDocument>,
    private readonly gemini: GeminiClient,
    private readonly tools: AiToolsService,
    private readonly cacheService: CacheService,
    private readonly documentSearch: DocumentSearchService,
  ) {}

  /** Every AI route calls this first: no key means 503, nothing else breaks. */
  assertAvailable(): void {
    if (!this.gemini.isConfigured()) {
      throw new ServiceUnavailableException(
        'AI Copilot is not configured on this server',
      );
    }
  }

  async createConversation(
    userId: string,
    dto: CreateConversationDto,
  ): Promise<AiConversationSummaryResponse> {
    this.assertAvailable();

    const ownerId = new Types.ObjectId(userId);
    await this.assertConversationQuota(ownerId);

    const created = await this.conversationModel.create({
      userId: ownerId,
      title: dto.title ?? DEFAULT_CONVERSATION_TITLE,
    });

    return this.toSummary(created.toObject());
  }

  async listConversations(
    userId: string,
  ): Promise<AiConversationSummaryResponse[]> {
    this.assertAvailable();

    const docs = await this.conversationModel
      .find({ userId: new Types.ObjectId(userId) })
      .select({ messages: 0 })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(AI_LIMITS.MAX_CONVERSATIONS_PER_USER)
      .lean<StoredConversation[]>()
      .exec();

    return docs.map((doc) => this.toSummary(doc));
  }

  async getConversation(
    userId: string,
    id: string,
  ): Promise<AiConversationResponse> {
    this.assertAvailable();

    const doc = await this.findOwned(userId, id);

    return {
      ...this.toSummary(doc),
      messages: (doc.messages ?? []).map((m) => this.toMessage(m)),
    };
  }

  async deleteConversation(userId: string, id: string): Promise<void> {
    this.assertAvailable();

    const result = await this.conversationModel
      .deleteOne({ _id: this.parseId(id), userId: new Types.ObjectId(userId) })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException('Conversation not found');
    }
  }

  /**
   * First message of a new conversation. The conversation is created only
   * once Gemini has answered, so a failed first message leaves nothing behind.
   */
  async startConversation(
    userId: string,
    dto: StartConversationDto,
  ): Promise<AiSendMessageResponse> {
    this.assertAvailable();

    const ownerId = new Types.ObjectId(userId);

    await this.assertConversationQuota(ownerId);

    // Foreign or unknown document = 404; not ready = 400.
    const scope: AiDocumentScope | null = dto.documentId
      ? await this.documentSearch
          .getReadyDocument(userId, dto.documentId)
          .then((doc) => ({ documentId: doc.id, fileName: doc.fileName }))
      : null;

    await this.enforceRateLimit(userId);

    const language = resolveReplyLanguage(dto.language, dto.content);
    const answer = await this.ask(
      userId,
      [this.toGeminiContent(AiMessageRole.USER, dto.content)],
      scope,
      language,
    );
    const [userMessage, assistantMessage] = this.buildExchange(
      dto.content,
      answer,
    );

    const created = await this.conversationModel.create({
      userId: ownerId,
      title: this.titleFrom(dto.content),
      messages: [userMessage, assistantMessage],
      messageCount: 2,
      documentId: scope ? new Types.ObjectId(scope.documentId) : null,
      documentName: scope?.fileName ?? null,
    });

    return {
      conversation: this.toSummary(created.toObject()),
      userMessage: this.toMessage(userMessage),
      assistantMessage: this.toMessage(assistantMessage),
      language,
    };
  }

  async sendMessage(
    userId: string,
    id: string,
    dto: SendMessageDto,
  ): Promise<AiSendMessageResponse> {
    this.assertAvailable();

    const conversation = await this.findOwned(userId, id);

    if (
      conversation.messageCount + 2 >
      AI_LIMITS.MAX_MESSAGES_PER_CONVERSATION
    ) {
      throw new BadRequestException(
        'This conversation is full. Start a new one to keep chatting.',
      );
    }

    await this.enforceRateLimit(userId);

    const content = dto.content;
    const language = resolveReplyLanguage(dto.language, content);
    const history = (conversation.messages ?? []).slice(
      -(AI_LIMITS.HISTORY_MESSAGES - 1),
    );
    const answer = await this.ask(
      userId,
      [
        ...history.map((m) => this.toGeminiContent(m.role, m.content)),
        this.toGeminiContent(AiMessageRole.USER, content),
      ],
      this.scopeOf(conversation),
      language,
    );

    // Saved only once Gemini answered, so a failed send can simply be retried.
    const [userMessage, assistantMessage] = this.buildExchange(content, answer);

    const update: Record<string, unknown> = {
      $push: { messages: { $each: [userMessage, assistantMessage] } },
      $inc: { messageCount: 2 },
    };

    if (
      conversation.messageCount === 0 &&
      conversation.title === DEFAULT_CONVERSATION_TITLE
    ) {
      update.$set = { title: this.titleFrom(content) };
    }

    const updated = await this.conversationModel
      .findOneAndUpdate(
        { _id: conversation._id, userId: conversation.userId },
        update,
        { new: true, projection: { messages: 0 } },
      )
      .lean<StoredConversation>()
      .exec();

    if (!updated) {
      // Deleted while Gemini was answering.
      throw new NotFoundException('Conversation not found');
    }

    return {
      conversation: this.toSummary(updated),
      userMessage: this.toMessage(userMessage),
      assistantMessage: this.toMessage(assistantMessage),
      language,
    };
  }

  /**
   * "Explain this page": one Copilot turn (same read-only tools, same per-user
   * rate limit, same deadline) with a fixed task for the page. Nothing is
   * saved, so it never adds a conversation.
   */
  async explainPage(
    userId: string,
    dto: ExplainPageDto,
    assistantName?: string,
  ): Promise<AiExplainResponse> {
    this.assertAvailable();

    const symbol = dto.symbol ?? null;
    const spoken = dto.style === AiAnswerStyle.SPOKEN;

    if (EXPLAIN_PAGES_WITH_SYMBOL.includes(dto.page) && !symbol) {
      throw new BadRequestException(
        `symbol is required to explain the ${dto.page} page`,
      );
    }

    await this.enforceRateLimit(userId);

    const language = resolveReplyLanguage(dto.language, dto.question ?? '');
    const answer = await this.ask(
      userId,
      [
        this.toGeminiContent(
          AiMessageRole.USER,
          buildExplainRequest(dto.page, symbol, dto.style),
        ),
      ],
      null,
      language,
      spoken && assistantName ? { assistantName } : null,
    );

    return {
      page: dto.page,
      symbol,
      text: spoken
        ? limitWords(toPlainSpeech(answer.text), SPOKEN_HARD_WORD_LIMIT)
        : limitWords(answer.text, EXPLAIN_HARD_WORD_LIMIT),
      sources: answer.sources.map(({ tool, label, ok }) => ({
        tool,
        label,
        ok,
      })),
      language,
    };
  }

  /**
   * Voice assistant: one spoken question with the page as context and the
   * last 3 exchanges (kept in the browser) for follow-ups. Same tools, rate
   * limit and deadline as the Copilot; nothing is saved. The assistant name
   * comes from the profile, never from the request.
   */
  async askVoice(
    userId: string,
    assistantName: string,
    dto: VoiceAskDto,
  ): Promise<AiVoiceResponse> {
    this.assertAvailable();

    await this.enforceRateLimit(userId);

    const history = (dto.history ?? []).slice(-AI_LIMITS.VOICE_HISTORY_MESSAGES);
    // Gemini expects the conversation to start with the user.
    const firstUser = history.findIndex((m) => m.role === AiMessageRole.USER);
    const usable = firstUser === -1 ? [] : history.slice(firstUser);
    const context = describePageContext(dto.page ?? null, dto.symbol ?? null);
    // Auto: the language of this question; "answer in English" wins for this answer only.
    const language = resolveReplyLanguage(dto.language, dto.message);

    const answer = await this.ask(
      userId,
      [
        ...usable.map((m) => this.toGeminiContent(m.role, m.content)),
        this.toGeminiContent(
          AiMessageRole.USER,
          context ? `${context}\n${dto.message}` : dto.message,
        ),
      ],
      null,
      language,
      { assistantName },
    );

    return {
      text: limitWords(toPlainSpeech(answer.text), SPOKEN_HARD_WORD_LIMIT),
      sources: answer.sources.map(({ tool, label, ok }) => ({
        tool,
        label,
        ok,
      })),
      language,
    };
  }

  // ----------------------------------------------------------- Gemini loop

  /**
   * One deadline covers everything, including a restart on the fallback
   * model. A restart begins again from `baseContents`: tool calls and
   * sources from the failed attempt are discarded.
   */
  private async ask(
    userId: string,
    baseContents: readonly Content[],
    scope: AiDocumentScope | null = null,
    language: ConcreteReplyLanguage = AiReplyLanguage.EN_IN,
    voice: AiVoiceOptions | null = null,
  ): Promise<CopilotAnswer> {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      AI_LIMITS.REQUEST_TIMEOUT_MS,
    );

    try {
      return await this.gemini.withModelFallback(
        (model) =>
          this.runToolLoop(
            userId,
            model,
            [...baseContents],
            scope,
            language,
            voice,
            controller.signal,
          ),
        controller.signal,
      );
    } catch (error) {
      throw this.toHttpError(error);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Up to MAX_TOOL_ROUNDS model turns may call tools; the turn after that
   * must answer in text.
   */
  private async runToolLoop(
    userId: string,
    model: string,
    contents: Content[],
    scope: AiDocumentScope | null,
    language: ConcreteReplyLanguage,
    voice: AiVoiceOptions | null,
    signal: AbortSignal,
  ): Promise<CopilotAnswer> {
    const sources = new Map<string, AiToolSource>();
    const systemInstruction = buildSystemPrompt(
      new Date().toISOString().slice(0, 10),
      scope,
      language,
      voice,
    );

    for (let round = 0; round <= AI_LIMITS.MAX_TOOL_ROUNDS; round++) {
      const turn = await this.gemini.generateTurn({
        model,
        systemInstruction,
        contents,
        functionDeclarations: AI_TOOL_DECLARATIONS,
        allowTools: round < AI_LIMITS.MAX_TOOL_ROUNDS,
        signal,
      });

      if (turn.functionCalls.length === 0) {
        if (!turn.text) {
          throw new BadGatewayException(
            'AI Copilot returned an empty answer. Please try again.',
          );
        }

        return { text: turn.text, sources: [...sources.values()] };
      }

      contents.push(
        turn.content ?? {
          role: 'model',
          parts: turn.functionCalls.map((functionCall) => ({ functionCall })),
        },
      );

      const parts: Part[] = await Promise.all(
        turn.functionCalls.map(async (call, index) => {
          const result =
            index < AI_LIMITS.MAX_CALLS_PER_ROUND
              ? await this.tools.execute(userId, call.name, call.args, {
                  documentId: scope?.documentId ?? null,
                })
              : {
                  response: { error: 'Too many tool calls in one step' },
                  source: null,
                };

          if (result.source) {
            const key = `${result.source.tool}:${result.source.label}`;
            const seen = sources.get(key);

            // A later success for the same data wins over an earlier failure.
            sources.set(key, seen?.ok ? seen : result.source);
          }

          return {
            functionResponse: {
              id: call.id,
              name: call.name,
              response: result.response,
            },
          };
        }),
      );

      if (signal.aborted) {
        throw new GeminiError('timeout', 'Gemini request deadline reached');
      }

      contents.push({ role: 'user', parts });
    }

    // Unreachable: the last round disables tools.
    throw new BadGatewayException('AI Copilot could not finish the answer.');
  }

  private buildExchange(
    content: string,
    answer: CopilotAnswer,
  ): [StoredMessage, StoredMessage] {
    const now = new Date();

    return [
      {
        _id: new Types.ObjectId(),
        role: AiMessageRole.USER,
        content,
        sources: [],
        createdAt: now,
      },
      {
        _id: new Types.ObjectId(),
        role: AiMessageRole.ASSISTANT,
        content: answer.text,
        sources: answer.sources,
        createdAt: new Date(now.getTime() + 1),
      },
    ];
  }

  private toHttpError(error: unknown): unknown {
    if (!(error instanceof GeminiError)) {
      return error;
    }

    switch (error.kind) {
      case 'not_configured':
        return new ServiceUnavailableException(
          'AI Copilot is not configured on this server',
        );
      case 'rate_limited':
        return new HttpException(
          'AI Copilot has hit its usage limit with the AI provider. Please wait a minute and try again.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      case 'unavailable':
        return new ServiceUnavailableException(
          'The AI service is temporarily unavailable. Please try again shortly.',
        );
      case 'timeout':
        return new GatewayTimeoutException(
          'AI Copilot took too long to answer. Please try again.',
        );
      case 'failed':
        this.logger.error(
          `Gemini rejected a request (status ${error.status ?? 'n/a'})`,
        );

        return new BadGatewayException(
          'AI Copilot could not process this request. Please try again.',
        );
    }
  }

  private async assertConversationQuota(
    ownerId: Types.ObjectId,
  ): Promise<void> {
    const count = await this.conversationModel.countDocuments({
      userId: ownerId,
    });

    if (count >= AI_LIMITS.MAX_CONVERSATIONS_PER_USER) {
      throw new BadRequestException(
        `You can keep up to ${AI_LIMITS.MAX_CONVERSATIONS_PER_USER} conversations. Delete one to start another.`,
      );
    }
  }

  private enforceRateLimit(userId: string): Promise<void> {
    return enforceAiRateLimit(this.cacheService, userId);
  }

  // --------------------------------------------------------------- helpers

  private async findOwned(
    userId: string,
    id: string,
  ): Promise<StoredConversation> {
    const doc = await this.conversationModel
      .findOne({ _id: this.parseId(id), userId: new Types.ObjectId(userId) })
      .lean<StoredConversation>()
      .exec();

    if (!doc) {
      throw new NotFoundException('Conversation not found');
    }

    return doc;
  }

  private parseId(id: string): Types.ObjectId {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new NotFoundException('Conversation not found');
    }

    return new Types.ObjectId(id);
  }

  private scopeOf(doc: StoredConversation): AiDocumentScope | null {
    return doc.documentId
      ? {
          documentId: doc.documentId.toString(),
          fileName: doc.documentName ?? 'document',
        }
      : null;
  }

  private toGeminiContent(role: AiMessageRole, text: string): Content {
    return {
      role: role === AiMessageRole.ASSISTANT ? 'model' : 'user',
      parts: [{ text }],
    };
  }

  private titleFrom(content: string): string {
    const oneLine = content.replace(/\s+/g, ' ').trim();
    const max = AI_LIMITS.TITLE_MAX_LENGTH;

    return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
  }

  private toSummary(doc: StoredConversation): AiConversationSummaryResponse {
    return {
      id: doc._id.toString(),
      title: doc.title,
      messageCount: doc.messageCount ?? 0,
      document: doc.documentId
        ? {
            id: doc.documentId.toString(),
            fileName: doc.documentName ?? 'document',
          }
        : null,
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  }

  private toMessage(m: StoredMessage): AiMessageResponse {
    return {
      id: m._id.toString(),
      role: m.role,
      content: m.content,
      sources: (m.sources ?? []).map(({ tool, label, ok }) => ({
        tool,
        label,
        ok,
      })),
      createdAt: new Date(m.createdAt).toISOString(),
    };
  }
}
