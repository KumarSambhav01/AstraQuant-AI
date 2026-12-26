import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  CopilotConversation,
  CopilotConversationSummary,
  CopilotSendResult,
} from "@/types/ai";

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
  startConversation: (content: string, documentId?: string): Promise<CopilotSendResult> =>
    unwrap(
      apiClient.post<ApiResponse<CopilotSendResult>>(
        "/ai/conversations/messages",
        documentId ? { content, documentId } : { content },
        { timeout: SEND_TIMEOUT_MS },
      ),
    ),

  sendMessage: (id: string, content: string): Promise<CopilotSendResult> =>
    unwrap(
      apiClient.post<ApiResponse<CopilotSendResult>>(
        `${path(id)}/messages`,
        { content },
        { timeout: SEND_TIMEOUT_MS },
      ),
    ),
};
