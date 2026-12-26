import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  CopilotConversation,
  CopilotConversationSummary,
  CopilotSendResult,
  ExplainPagePayload,
  ExplainPageResult,
  VoiceAskPayload,
  VoiceAskResult,
} from "@/types/ai";
import type { VoiceLanguage } from "@/store/voice.store";

/** Gemini may run several tool rounds; the backend gives up after 45 s. */
const SEND_TIMEOUT_MS = 60_000;

const path = (id: string) => `/ai/conversations/${encodeURIComponent(id)}`;

export const aiService = {
  listConversations: (): Promise<CopilotConversationSummary[]> =>
    unwrap(apiClient.get<ApiResponse<CopilotConversationSummary[]>>("/ai/conversations")),

  getConversation: (id: string): Promise<CopilotConversation> =>
    unwrap(apiClient.get<ApiResponse<CopilotConversation>>(path(id))),

  deleteConversation: async (id: string): Promise<void> => {
    await apiClient.delete(path(id));
  },

  /** First message: the conversation is created only if an answer arrives. */
  /** With documentId the conversation only searches that document. */
  /** `language` = the voice setting; the answer comes back in it (symbols and figures unchanged). */
  startConversation: (
    content: string,
    documentId?: string,
    language?: VoiceLanguage,
  ): Promise<CopilotSendResult> =>
    unwrap(
      apiClient.post<ApiResponse<CopilotSendResult>>(
        "/ai/conversations/messages",
        { content, ...(documentId ? { documentId } : {}), ...(language ? { language } : {}) },
        { timeout: SEND_TIMEOUT_MS },
      ),
    ),

  sendMessage: (id: string, content: string, language?: VoiceLanguage): Promise<CopilotSendResult> =>
    unwrap(
      apiClient.post<ApiResponse<CopilotSendResult>>(
        `${path(id)}/messages`,
        { content, ...(language ? { language } : {}) },
        { timeout: SEND_TIMEOUT_MS },
      ),
    ),

  /** "Explain this page": one Copilot turn, nothing saved. Same AI rate limit. */
  explainPage: (payload: ExplainPagePayload): Promise<ExplainPageResult> =>
    unwrap(
      apiClient.post<ApiResponse<ExplainPageResult>>("/ai/explain", payload, {
        timeout: SEND_TIMEOUT_MS,
      }),
    ),

  /** Voice assistant: one spoken question with page context; nothing saved. Same AI rate limit. */
  askVoice: (payload: VoiceAskPayload, signal?: AbortSignal): Promise<VoiceAskResult> =>
    unwrap(
      apiClient.post<ApiResponse<VoiceAskResult>>("/ai/voice", payload, {
        timeout: SEND_TIMEOUT_MS,
        signal,
      }),
    ),

  /** Spoken "explain this page" for the voice assistant. */
  explainPageSpoken: (payload: ExplainPagePayload, signal?: AbortSignal): Promise<ExplainPageResult> =>
    unwrap(
      apiClient.post<ApiResponse<ExplainPageResult>>(
        "/ai/explain",
        { ...payload, style: "spoken" },
        { timeout: SEND_TIMEOUT_MS, signal },
      ),
    ),
};
