import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import {
  ApiBadRequestResponse,
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { AuthService } from './auth.service';
import { CurrentUser } from './decorators';
import { AuthRateLimit, JwtAuthGuard } from './guards';
import type { UserDocument } from '../users';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  AuthTokensResponse,
  ChangePasswordDto,
  DeleteAccountDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdateProfileDto,
  UserProfileResponse,
  VerifyEmailDto,
} from './dto/account.dto';

class RefreshTokenDto {
  @IsString()
  @MinLength(1)
  refreshToken!: string;
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @AuthRateLimit('register')
  @ApiTooManyRequestsResponse({ description: 'Too many registrations from this IP' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(
      dto.name,
      dto.email,
      dto.password,
    );
  }

  @Post('login')
  @AuthRateLimit('login')
  @ApiTooManyRequestsResponse({ description: 'Too many sign-in attempts from this IP' })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(
      dto.email,
      dto.password,
    );
  }

  @Post('refresh')
  @AuthRateLimit('refresh')
  @ApiTooManyRequestsResponse({ description: 'Too many refreshes from this IP' })
  @ApiConflictResponse({ description: 'Another request refreshed this session moments ago' })
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  async logout(@Body() dto: RefreshTokenDto) {
    await this.authService.logout(dto.refreshToken);

    return {
      message: 'Logged out successfully',
    };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @AuthRateLimit('email')
  @ApiOperation({ summary: 'Email a password reset link. Same answer whether or not the account exists.' })
  @ApiAcceptedResponse({ description: 'Request received' })
  @ApiServiceUnavailableResponse({ description: 'Email is not set up on this server' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    this.authService.requestPasswordReset(dto.email);

    return {
      message: 'If an account uses this email, a reset link is on its way.',
    };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @AuthRateLimit('login')
  @ApiOperation({ summary: 'Set a new password with an emailed token. Signs out every device.' })
  @ApiBadRequestResponse({ description: 'Link used, expired or invalid' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword);

    return { message: 'Password changed. You can log in now.' };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @AuthRateLimit('login')
  @ApiOperation({ summary: 'Confirm an email address with an emailed token' })
  @ApiBadRequestResponse({ description: 'Link used, expired or invalid' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.authService.verifyEmail(dto.token);

    return { message: 'Email confirmed. Thank you.' };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @AuthRateLimit('email')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Send the email confirmation link again' })
  @ApiServiceUnavailableResponse({ description: 'Email is not set up, or sending failed' })
  async resendVerification(@CurrentUser() user: UserDocument) {
    await this.authService.resendVerification(user);

    return { message: 'We sent you a new link.' };
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  @AuthRateLimit('login')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Permanently delete the account and all its data (password required)' })
  @ApiBadRequestResponse({ description: 'Password is incorrect' })
  async deleteAccount(
    @CurrentUser() user: UserDocument,
    @Body() dto: DeleteAccountDto,
  ) {
    await this.authService.deleteAccount(user._id.toString(), dto.password);

    return { message: 'Your account and all its data were deleted.' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOkResponse({ type: UserProfileResponse })
  getCurrentUser(@CurrentUser() user: UserDocument): UserProfileResponse {
    return this.authService.toProfile(user);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary:
      "Update the signed-in user's name, display currency, tour/guide state or voice assistant settings (email cannot change)",
  })
  @ApiOkResponse({ type: UserProfileResponse })
  @ApiBadRequestResponse({
    description:
      'Name must be 2–100 characters, currency must be supported, at least one field',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  updateProfile(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfileResponse> {
    return this.authService.updateProfile(user._id.toString(), {
      name: dto.name,
      displayCurrency: dto.displayCurrency,
      tourStatus: dto.tourStatus,
      checklistHidden: dto.checklistHidden,
      assistantName: dto.assistantName,
      voiceHelp: dto.voiceHelp,
      voiceWelcomeSeen: dto.voiceWelcomeSeen,
      whatsNewSeen: dto.whatsNewSeen,
    });
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary:
      'Change password (current one required). Signs out every other session and returns new tokens for this one.',
  })
  @ApiOkResponse({ type: AuthTokensResponse })
  @ApiBadRequestResponse({
    description:
      'Current password incorrect, new password same as current, or new password not 8–128 characters',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  changePassword(
    @CurrentUser() user: UserDocument,
    @Body() dto: ChangePasswordDto,
  ): Promise<AuthTokensResponse> {
    return this.authService.changePassword(
      user._id.toString(),
      dto.currentPassword,
      dto.newPassword,
    );
  }
}
