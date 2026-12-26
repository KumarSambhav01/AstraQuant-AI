import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import { AI_LIMITS } from '../ai.constants';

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
}
