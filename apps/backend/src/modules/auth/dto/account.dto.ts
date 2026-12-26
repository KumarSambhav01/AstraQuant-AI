import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import {
  ASSISTANT_NAME_PATTERN,
  TOUR_STATUSES,
  type TourStatus,
  WHATS_NEW_KEY_PATTERN,
} from '../../users/user.schema';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** Send at least one field. name has the RegisterDto.name limits. */
export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Ada Lovelace', minLength: 2, maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    example: 'INR',
    description:
      'ISO 4217 code amounts are shown in; must be one of GET /currency/rates',
  })
  @IsOptional()
  @Transform(upper)
  @IsString()
  @Matches(/^[A-Z]{3}$/, {
    message: 'displayCurrency must be a 3-letter currency code',
  })
  displayCurrency?: string;

  @ApiPropertyOptional({
    enum: TOUR_STATUSES,
    description: 'Guided tour progress; pending shows the first-login offer again',
  })
  @IsOptional()
  @IsIn(TOUR_STATUSES, {
    message: `tourStatus must be one of ${TOUR_STATUSES.join(', ')}`,
  })
  tourStatus?: TourStatus;

  @ApiPropertyOptional({ description: 'Hide the dashboard "Get started" checklist' })
  @IsOptional()
  @IsBoolean()
  checklistHidden?: boolean;

  @ApiPropertyOptional({
    example: 'Astra',
    minLength: 2,
    maxLength: 20,
    description:
      'Name of the voice assistant: 2–20 letters in any script (no spaces, digits or symbols)',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(ASSISTANT_NAME_PATTERN, {
    message: 'Assistant name must be 2–20 letters (any language), without spaces, digits or symbols',
  })
  assistantName?: string;

  @ApiPropertyOptional({ description: 'Voice help mode on or off' })
  @IsOptional()
  @IsBoolean()
  voiceHelp?: boolean;

  @ApiPropertyOptional({ description: 'The first-login voice welcome was shown' })
  @IsOptional()
  @IsBoolean()
  voiceWelcomeSeen?: boolean;

  @ApiPropertyOptional({
    example: '2026-12',
    description: 'Release key of the "What\'s new" card the user closed',
  })
  @IsOptional()
  @IsString()
  @Matches(WHATS_NEW_KEY_PATTERN, { message: 'whatsNewSeen must be 1–20 letters, digits, dots, dashes or underscores' })
  whatsNewSeen?: string;
}

/** newPassword follows the RegisterDto.password rules. */
export class ChangePasswordDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}

const EMAIL_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export class ForgotPasswordDto {
  @ApiProperty({ example: 'ada@example.com' })
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'Token from the emailed link' })
  @IsString()
  @Matches(EMAIL_TOKEN_PATTERN, { message: 'This link is not valid' })
  token!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}

export class VerifyEmailDto {
  @ApiProperty({ description: 'Token from the emailed link' })
  @IsString()
  @Matches(EMAIL_TOKEN_PATTERN, { message: 'This link is not valid' })
  token!: string;
}

export class DeleteAccountDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class UserProfileResponse {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ example: 'USD' }) displayCurrency!: string;
  @ApiProperty({ enum: TOUR_STATUSES, example: 'pending' }) tourStatus!: TourStatus;
  @ApiProperty({ example: false }) checklistHidden!: boolean;
  @ApiProperty({ example: 'Astra' }) assistantName!: string;
  @ApiProperty({ example: false }) voiceHelp!: boolean;
  @ApiProperty({ example: false }) voiceWelcomeSeen!: boolean;
  @ApiProperty({ example: '' }) whatsNewSeen!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() emailVerified!: boolean;
  /** The server can send email (reset and verification links). */
  @ApiProperty() emailAvailable!: boolean;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class AuthTokensResponse {
  @ApiProperty() accessToken!: string;
  @ApiProperty() refreshToken!: string;
}
