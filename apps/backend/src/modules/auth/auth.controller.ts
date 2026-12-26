import {
  Body,
  Controller,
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
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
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
  UpdateProfileDto,
  UserProfileResponse,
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
