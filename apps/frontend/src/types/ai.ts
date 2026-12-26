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

/** Mirrors backend AiExplainPage. */
export type ExplainPage =
  | "overview"
  | "portfolio"
  | "risk"
  | "markets"
  | "stock"
  | "research"
  | "watchlist"
  | "news"
  | "documents"
  | "copilot"
  | "notifications"
  | "alerts"
  | "settings";

export type ReplyLanguage = "en-IN" | "en-US" | "hi-IN";

export interface ExplainPagePayload {
  page: ExplainPage;
  /** Required for stock and research. */
  symbol?: string;
  language?: ReplyLanguage;
  /** spoken = at most 80 simple words in plain sentences, for reading aloud. */
  style?: "text" | "spoken";
}

/** One earlier voice message (kept in the browser only). */
export interface VoiceHistoryItem {
  role: CopilotRole;
  content: string;
}

/** Body of POST /ai/voice. */
export interface VoiceAskPayload {
  message: string;
  page?: ExplainPage;
  symbol?: string;
  language?: ReplyLanguage;
  /** The last 3 exchanges, oldest first. */
  history?: VoiceHistoryItem[];
}

export interface VoiceAskResult {
  /** Plain sentences, at most ~80 words. */
  text: string;
  sources: CopilotSource[];
}

export interface ExplainPageResult {
  page: ExplainPage;
  symbol: string | null;
  /** Markdown, about 120 words at most. */
  text: string;
  sources: CopilotSource[];
}

export interface CopilotSendResult {
  conversation: CopilotConversationSummary;
  userMessage: CopilotMessage;
  assistantMessage: CopilotMessage;
}
