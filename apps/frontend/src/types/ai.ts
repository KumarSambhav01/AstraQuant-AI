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

/** "auto" = reply in the language of the question. */
export type ReplyLanguage = "auto" | "en-IN" | "en-US" | "hi-IN";
/** The language an answer is written in. */
export type AnswerLanguage = Exclude<ReplyLanguage, "auto">;

export interface ExplainPagePayload {
  page: ExplainPage;
  /** Required for stock and research. */
  symbol?: string;
  language?: ReplyLanguage;
  /** spoken = at most 80 simple words in plain sentences, for reading aloud. */
  style?: "text" | "spoken";
  /** What the user said; only picks the reply language in auto. */
  question?: string;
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
  /** Language the answer is written in: read it with a matching voice. */
  language: AnswerLanguage;
}

export interface ExplainPageResult {
  page: ExplainPage;
  symbol: string | null;
  /** Markdown, about 120 words at most. */
  text: string;
  sources: CopilotSource[];
  language: AnswerLanguage;
}

export interface CopilotSendResult {
  conversation: CopilotConversationSummary;
  userMessage: CopilotMessage;
  assistantMessage: CopilotMessage;
  language: AnswerLanguage;
}
