import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import {
  MarkAllReadResponse,
  NotificationResponse,
  PaginatedNotificationsResponse,
  UnreadCountResponse,
} from './dto/notification-response.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications, newest first' })
  @ApiOkResponse({ type: PaginatedNotificationsResponse })
  async list(
    @CurrentUser() user: UserDocument,
    @Query() query: ListNotificationsQueryDto,
  ): Promise<PaginatedNotificationsResponse> {
    return this.notificationsService.list(user._id.toString(), query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Number of unread notifications' })
  @ApiOkResponse({ type: UnreadCountResponse })
  async unreadCount(
    @CurrentUser() user: UserDocument,
  ): Promise<UnreadCountResponse> {
    return {
      count: await this.notificationsService.countUnread(user._id.toString()),
    };
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark every notification read' })
  @ApiOkResponse({ type: MarkAllReadResponse })
  async markAllRead(
    @CurrentUser() user: UserDocument,
  ): Promise<MarkAllReadResponse> {
    return this.notificationsService.markAllRead(user._id.toString());
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification read' })
  @ApiParam({ name: 'id', description: 'Notification id' })
  @ApiOkResponse({ type: NotificationResponse })
  @ApiNotFoundResponse({ description: 'Notification not found' })
  async markRead(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<NotificationResponse> {
    return this.notificationsService.markRead(user._id.toString(), id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a notification' })
  @ApiParam({ name: 'id', description: 'Notification id' })
  @ApiOkResponse({ description: 'Notification deleted' })
  @ApiNotFoundResponse({ description: 'Notification not found' })
  async remove(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<void> {
    return this.notificationsService.remove(user._id.toString(), id);
  }
}
