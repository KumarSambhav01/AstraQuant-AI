import { ApiProperty } from '@nestjs/swagger';

import {
  AiExplainPage,
  AiMessageRole,
  AiToolName,
  type ConcreteReplyLanguage,
} from '../ai.constants';

export class AiMessageSourceResponse {
  @ApiProperty({ enum: AiToolName, example: AiToolName.GET_QUOTE })
  tool!: AiToolName;

  @ApiProperty({ example: 'Quote: AAPL' })
  label!: string;

  @ApiProperty({ description: 'false when the tool returned no data' })
  ok!: boolean;
}

export class AiMessageResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: AiMessageRole })
  role!: AiMessageRole;

  @ApiProperty({ description: 'Markdown for assistant messages' })
  content!: string;

  @ApiProperty({ type: [AiMessageSourceResponse] })
  sources!: AiMessageSourceResponse[];

  @ApiProperty()
  createdAt!: string;
}

export class AiConversationDocumentResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'AAPL-10K-2025.pdf' })
  fileName!: string;
}

export class AiConversationSummaryResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  messageCount!: number;

  @ApiProperty({
    type: AiConversationDocumentResponse,
    nullable: true,
    description: 'The document this conversation is limited to',
  })
  document!: AiConversationDocumentResponse | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class AiConversationResponse extends AiConversationSummaryResponse {
  @ApiProperty({ type: [AiMessageResponse] })
  messages!: AiMessageResponse[];
}

export class AiSendMessageResponse {
  @ApiProperty({ type: AiConversationSummaryResponse })
  conversation!: AiConversationSummaryResponse;

  @ApiProperty({ type: AiMessageResponse })
  userMessage!: AiMessageResponse;

  @ApiProperty({ type: AiMessageResponse })
  assistantMessage!: AiMessageResponse;

  @ApiProperty({ enum: ['en-IN', 'en-US', 'hi-IN'], description: 'Language the answer is written in' })
  language!: ConcreteReplyLanguage;
}

export class AiExplainResponse {
  @ApiProperty({ enum: AiExplainPage })
  page!: AiExplainPage;

  @ApiProperty({ nullable: true, example: 'AAPL' })
  symbol!: string | null;

  @ApiProperty({
    description: 'Short plain-words explanation (Markdown, at most ~120 words)',
  })
  text!: string;

  @ApiProperty({ type: [AiMessageSourceResponse] })
  sources!: AiMessageSourceResponse[];

  @ApiProperty({ enum: ['en-IN', 'en-US', 'hi-IN'], description: 'Language the answer is written in' })
  language!: ConcreteReplyLanguage;
}

export class AiVoiceResponse {
  @ApiProperty({
    description: 'Plain spoken sentences, at most ~80 words, no Markdown',
  })
  text!: string;

  @ApiProperty({ type: [AiMessageSourceResponse] })
  sources!: AiMessageSourceResponse[];

  @ApiProperty({
    enum: ['en-IN', 'en-US', 'hi-IN'],
    description: 'Language the answer is written in (read it with a matching voice)',
  })
  language!: ConcreteReplyLanguage;
}
