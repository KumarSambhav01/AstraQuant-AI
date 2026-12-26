import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { AlertsService } from './alerts.service';
import {
  AlertResponse,
  AlertsListResponse,
  ListAlertsQueryDto,
} from './dto/alert-response.dto';
import { CreateAlertDto } from './dto/create-alert.dto';

@ApiTags('Price alerts')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@UseGuards(JwtAuthGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a price alert',
    description:
      'Checked once right away with the current quote, then about every 5 minutes while the backend runs. Fires once, then becomes "triggered".',
  })
  @ApiCreatedResponse({ type: AlertResponse })
  @ApiBadRequestResponse({
    description: 'Invalid input, unknown symbol, or 20 active alerts already',
  })
  @ApiConflictResponse({ description: 'Exact duplicate of an active alert' })
  @ApiTooManyRequestsResponse({ description: 'Market data rate limit' })
  async create(
    @CurrentUser() user: UserDocument,
    @Body() body: CreateAlertDto,
  ): Promise<AlertResponse> {
    return this.alertsService.create(user._id.toString(), body);
  }

  @Get()
  @ApiOperation({ summary: 'List your alerts, newest first (max 100)' })
  @ApiOkResponse({ type: AlertsListResponse })
  async list(
    @CurrentUser() user: UserDocument,
    @Query() query: ListAlertsQueryDto,
  ): Promise<AlertsListResponse> {
    return this.alertsService.list(user._id.toString(), query);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an alert' })
  @ApiParam({ name: 'id', description: 'Alert id' })
  @ApiOkResponse({ description: 'Alert deleted' })
  @ApiNotFoundResponse({ description: 'Alert not found' })
  async remove(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<void> {
    return this.alertsService.remove(user._id.toString(), id);
  }
}
