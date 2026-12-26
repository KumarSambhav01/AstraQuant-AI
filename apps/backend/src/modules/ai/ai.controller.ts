import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiGatewayTimeoutResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { AiService } from './ai.service';
import { AI_LIMITS } from './ai.constants';
import {
  CreateConversationDto,
  SendMessageDto,
  StartConversationDto,
} from './dto/ai-request.dto';
import {
  AiConversationResponse,
  AiConversationSummaryResponse,
  AiSendMessageResponse,
} from './dto/ai-response.dto';

@ApiTags('AI Copilot')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiServiceUnavailableResponse({
  description: 'GEMINI_API_KEY not set, or the AI provider is down',
})
@UseGuards(JwtAuthGuard)
@Controller('ai/conversations')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post()
  @ApiOperation({ summary: 'Start a conversation' })
  @ApiCreatedResponse({ type: AiConversationSummaryResponse })
  @ApiBadRequestResponse({
    description: 'Invalid title or too many conversations',
  })
  async create(
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateConversationDto,
  ): Promise<AiConversationSummaryResponse> {
    return this.aiService.createConversation(user._id.toString(), dto);
  }

  @Post('messages')
  @ApiOperation({
    summary: 'Start a conversation with its first message',
    description:
      'Same rules as sending a message. The conversation is created only when the answer arrives, so a failed first message leaves no empty conversation. Pass documentId to limit the conversation to one of your ready documents.',
  })
  @ApiCreatedResponse({ type: AiSendMessageResponse })
  @ApiBadRequestResponse({
    description:
      'Empty or too long message, too many conversations, or the document is not ready',
  })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @ApiTooManyRequestsResponse({
    description: 'Per-user message limit or AI provider quota reached',
  })
  @ApiBadGatewayResponse({ description: 'AI provider rejected the request' })
  @ApiGatewayTimeoutResponse({ description: 'AI provider took too long' })
  async start(
    @CurrentUser() user: UserDocument,
    @Body() dto: StartConversationDto,
  ): Promise<AiSendMessageResponse> {
    return this.aiService.startConversation(user._id.toString(), dto);
  }

  @Get()
  @ApiOperation({ summary: 'Your conversations, most recently active first' })
  @ApiOkResponse({ type: [AiConversationSummaryResponse] })
  async list(
    @CurrentUser() user: UserDocument,
  ): Promise<AiConversationSummaryResponse[]> {
    return this.aiService.listConversations(user._id.toString());
  }

  @Get(':id')
  @ApiOperation({ summary: 'A conversation with its messages' })
  @ApiParam({ name: 'id', description: 'Conversation id' })
  @ApiOkResponse({ type: AiConversationResponse })
  @ApiNotFoundResponse({ description: 'Conversation not found' })
  async get(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<AiConversationResponse> {
    return this.aiService.getConversation(user._id.toString(), id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a conversation' })
  @ApiParam({ name: 'id', description: 'Conversation id' })
  @ApiOkResponse({ description: 'Conversation deleted' })
  @ApiNotFoundResponse({ description: 'Conversation not found' })
  async remove(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<void> {
    return this.aiService.deleteConversation(user._id.toString(), id);
  }

  @Post(':id/messages')
  @ApiOperation({
    summary: `Ask the Copilot (max ${AI_LIMITS.MESSAGE_MAX_LENGTH} chars, ${AI_LIMITS.RATE_LIMIT_MESSAGES}/min)`,
    description:
      'Sends the last 10 messages to Gemini with read-only tools (quote, your portfolio, your watchlist, company news, your documents). Both messages are saved only when an answer arrives.',
  })
  @ApiParam({ name: 'id', description: 'Conversation id' })
  @ApiCreatedResponse({ type: AiSendMessageResponse })
  @ApiBadRequestResponse({
    description: 'Empty or too long message, or conversation full',
  })
  @ApiNotFoundResponse({ description: 'Conversation not found' })
  @ApiTooManyRequestsResponse({
    description: 'Per-user message limit or AI provider quota reached',
  })
  @ApiBadGatewayResponse({ description: 'AI provider rejected the request' })
  @ApiGatewayTimeoutResponse({ description: 'AI provider took too long' })
  async sendMessage(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ): Promise<AiSendMessageResponse> {
    return this.aiService.sendMessage(user._id.toString(), id, dto);
  }
}
