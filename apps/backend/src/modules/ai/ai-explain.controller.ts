import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiGatewayTimeoutResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';
import type { UserDocument } from '../users';

import { DEFAULT_ASSISTANT_NAME } from '../users/user.schema';

import { AiService } from './ai.service';
import { EXPLAIN_MAX_WORDS, SPOKEN_MAX_WORDS } from './ai.constants';
import { ExplainPageDto, VoiceAskDto } from './dto/ai-request.dto';
import { AiExplainResponse, AiVoiceResponse } from './dto/ai-response.dto';

const assistantNameOf = (user: UserDocument): string =>
  user.assistantName || DEFAULT_ASSISTANT_NAME;

@ApiTags('AI Copilot')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiServiceUnavailableResponse({
  description: 'GEMINI_API_KEY not set, or the AI provider is down',
})
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiExplainController {
  constructor(private readonly aiService: AiService) {}

  @Post('explain')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: `Explain a page in plain words (max ${EXPLAIN_MAX_WORDS} words)`,
    description:
      'One Copilot turn with the same read-only tools, per-user AI rate limit and deadline. Nothing is saved. symbol is required for the stock and research pages.',
  })
  @ApiOkResponse({ type: AiExplainResponse })
  @ApiBadRequestResponse({
    description: 'Unknown page, invalid symbol/language, or missing symbol',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-user AI limit or AI provider quota reached',
  })
  @ApiBadGatewayResponse({ description: 'AI provider rejected the request' })
  @ApiGatewayTimeoutResponse({ description: 'AI provider took too long' })
  explain(
    @CurrentUser() user: UserDocument,
    @Body() dto: ExplainPageDto,
  ): Promise<AiExplainResponse> {
    return this.aiService.explainPage(
      user._id.toString(),
      dto,
      assistantNameOf(user),
    );
  }

  @Post('voice')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: `Ask the voice assistant (spoken answer, max ${SPOKEN_MAX_WORDS} words)`,
    description:
      'One Copilot turn with the same read-only tools, per-user AI rate limit and deadline, the current page as context and up to 3 earlier exchanges sent by the browser. Nothing is saved. The answer is plain sentences for reading aloud.',
  })
  @ApiOkResponse({ type: AiVoiceResponse })
  @ApiBadRequestResponse({
    description: 'Empty/too long message, invalid page, symbol, language or history',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-user AI limit or AI provider quota reached',
  })
  @ApiBadGatewayResponse({ description: 'AI provider rejected the request' })
  @ApiGatewayTimeoutResponse({ description: 'AI provider took too long' })
  askVoice(
    @CurrentUser() user: UserDocument,
    @Body() dto: VoiceAskDto,
  ): Promise<AiVoiceResponse> {
    return this.aiService.askVoice(
      user._id.toString(),
      assistantNameOf(user),
      dto,
    );
  }
}
