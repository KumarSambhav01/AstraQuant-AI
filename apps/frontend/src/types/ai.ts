export type CopilotRole = "user" | "assistant";

export type CopilotToolName =
  | "getQuote"
  | "getPortfolio"
  | "getWatchlist"
  | "getCompanyNews"
  | "searchDocuments"
  | "getCompanyReport"
  | "getPortfolioRisk";

/** A tool call that fed an answer ("data used"). */
export interface CopilotSource {
  tool: CopilotToolName;
  label: string;
  /** false when the data was unavailable. */
  ok: boolean;
}

export interface CopilotMessage {
  id: string;
  role: CopilotRole;
  /** Markdown for assistant messages. */
  content: string;
  sources: CopilotSource[];
  createdAt: string;
}

export interface CopilotConversationSummary {
  id: string;
  title: string;
  messageCount: number;
  /** Set when the conversation is limited to one uploaded document. */
  document: { id: string; fileName: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CopilotConversation extends CopilotConversationSummary {
  messages: CopilotMessage[];
}

export interface CopilotSendResult {
  conversation: CopilotConversationSummary;
  userMessage: CopilotMessage;
  assistantMessage: CopilotMessage;
}
