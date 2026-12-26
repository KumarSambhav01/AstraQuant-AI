import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import {
  AI_LIMITS,
  AI_SYMBOL_PATTERN,
  AiAnswerStyle,
  AiExplainPage,
  AiMessageRole,
  AiReplyLanguage,
} from '../ai.constants';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateConversationDto {
  @ApiPropertyOptional({
    example: 'Tech holdings check-in',
    maxLength: AI_LIMITS.TITLE_MAX_LENGTH,
    description: 'Defaults to the first message once one is sent',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_LIMITS.TITLE_MAX_LENGTH)
  title?: string;
}

export class SendMessageDto {
  @ApiProperty({
    example: 'How is my portfolio doing today?',
    maxLength: AI_LIMITS.MESSAGE_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Message cannot be empty' })
  @MaxLength(AI_LIMITS.MESSAGE_MAX_LENGTH, {
    message: `Message must be at most ${AI_LIMITS.MESSAGE_MAX_LENGTH} characters`,
  })
  content!: string;

  @ApiPropertyOptional({
    enum: AiReplyLanguage,
    default: AiReplyLanguage.EN_IN,
    description:
      'Language of the answer (the voice setting; auto = the language of the question). "answer in English/Hindi" in the message wins. Symbols and figures stay unchanged.',
  })
  @IsOptional()
  @IsEnum(AiReplyLanguage, {
    message: `language must be one of ${Object.values(AiReplyLanguage).join(', ')}`,
  })
  language?: AiReplyLanguage;
}

/** Body of POST /ai/explain: a short spoken-style explanation of one page. */
export class ExplainPageDto {
  @ApiProperty({ enum: AiExplainPage, example: AiExplainPage.PORTFOLIO })
  @IsEnum(AiExplainPage, {
    message: `page must be one of ${Object.values(AiExplainPage).join(', ')}`,
  })
  page!: AiExplainPage;

  @ApiPropertyOptional({
    example: 'AAPL',
    description: 'Required for the stock and research pages',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(AI_SYMBOL_PATTERN, { message: 'symbol must be a valid ticker' })
  symbol?: string;

  @ApiPropertyOptional({
    enum: AiReplyLanguage,
    default: AiReplyLanguage.EN_IN,
    description: 'auto = the language of the question',
  })
  @IsOptional()
  @IsEnum(AiReplyLanguage, {
    message: `language must be one of ${Object.values(AiReplyLanguage).join(', ')}`,
  })
  language?: AiReplyLanguage;

  @ApiPropertyOptional({
    enum: AiAnswerStyle,
    default: AiAnswerStyle.TEXT,
    description:
      'spoken = at most 80 simple words in plain sentences (no Markdown), for reading aloud',
  })
  @IsOptional()
  @IsEnum(AiAnswerStyle, {
    message: `style must be one of ${Object.values(AiAnswerStyle).join(', ')}`,
  })
  style?: AiAnswerStyle;

  @ApiPropertyOptional({
    maxLength: AI_LIMITS.VOICE_MESSAGE_MAX_LENGTH,
    description: 'What the user said, only to pick the reply language in auto (not sent to the AI)',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(AI_LIMITS.VOICE_MESSAGE_MAX_LENGTH)
  question?: string;
}

/** One earlier message of the voice conversation (kept only in the browser). */
export class VoiceHistoryItemDto {
  @ApiProperty({ enum: AiMessageRole })
  @IsEnum(AiMessageRole, {
    message: `role must be one of ${Object.values(AiMessageRole).join(', ')}`,
  })
  role!: AiMessageRole;

  @ApiProperty({ maxLength: AI_LIMITS.VOICE_HISTORY_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_LIMITS.VOICE_HISTORY_MAX_LENGTH)
  content!: string;
}

/** Body of POST /ai/voice: one spoken question to the voice assistant. Nothing is saved. */
export class VoiceAskDto {
  @ApiProperty({
    example: 'How did my portfolio do today?',
    maxLength: AI_LIMITS.VOICE_MESSAGE_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Message cannot be empty' })
  @MaxLength(AI_LIMITS.VOICE_MESSAGE_MAX_LENGTH, {
    message: `Message must be at most ${AI_LIMITS.VOICE_MESSAGE_MAX_LENGTH} characters`,
  })
  message!: string;

  @ApiPropertyOptional({
    enum: AiExplainPage,
    description: 'The page the user is on (context for "this page")',
  })
  @IsOptional()
  @IsEnum(AiExplainPage, {
    message: `page must be one of ${Object.values(AiExplainPage).join(', ')}`,
  })
  page?: AiExplainPage;

  @ApiPropertyOptional({ example: 'AAPL', description: 'Stock shown on the page' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(AI_SYMBOL_PATTERN, { message: 'symbol must be a valid ticker' })
  symbol?: string;

  @ApiPropertyOptional({
    enum: AiReplyLanguage,
    default: AiReplyLanguage.EN_IN,
    description: 'auto = the language of the question',
  })
  @IsOptional()
  @IsEnum(AiReplyLanguage, {
    message: `language must be one of ${Object.values(AiReplyLanguage).join(', ')}`,
  })
  language?: AiReplyLanguage;

  @ApiPropertyOptional({
    type: [VoiceHistoryItemDto],
    maxItems: AI_LIMITS.VOICE_HISTORY_MESSAGES,
    description: 'The last 3 exchanges, oldest first, for follow-up questions',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(AI_LIMITS.VOICE_HISTORY_MESSAGES, {
    message: `history may hold at most ${AI_LIMITS.VOICE_HISTORY_MESSAGES} messages`,
  })
  @ValidateNested({ each: true })
  @Type(() => VoiceHistoryItemDto)
  history?: VoiceHistoryItemDto[];
}

export class StartConversationDto extends SendMessageDto {
  @ApiPropertyOptional({
    example: '665f1c2e8b3a4d0012345678',
    description:
      'Limit the conversation to one of your ready documents (searchDocuments only searches it)',
  })
  @IsOptional()
  @IsMongoId({ message: 'documentId must be a valid document id' })
  documentId?: string;
}
