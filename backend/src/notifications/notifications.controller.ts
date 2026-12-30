
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { NotificationsService } from './notifications.service';

import { GetNotificationsQueryDto } from './dto/get-notifications-query.dto';
import { NotificationIdParamDto } from './dto/notification-id-param.dto';

import { BetterAuthGuard } from '../auth/guards/better-auth.guard';

@Controller('notifications')
@UseGuards(BetterAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Get authenticated user's notifications.
   */
  @Get()
  getNotifications(
    @Req() req: any,
    @Query() query: GetNotificationsQueryDto,
  ) {
    return this.notificationsService.getNotifications(
      req.auth.user.id,
      query,
    );
  }

  /**
   * Get authenticated user's unread notification count.
   */
  @Get('unread-count')
  getUnreadCount(@Req() req: any) {
    return this.notificationsService.getUnreadCount(
      req.auth.user.id,
    );
  }

  /**
   * Mark a specific notification as read.
   */
  @Patch(':id/read')
  markAsRead(
    @Req() req: any,
    @Param() params: NotificationIdParamDto,
  ) {
    return this.notificationsService.markAsRead(
      req.auth.user.id,
      params.id,
    );
  }

  /**
   * Mark all notifications as read.
   */
  @Patch('read-all')
  markAllAsRead(@Req() req: any) {
    return this.notificationsService.markAllAsRead(
      req.auth.user.id,
    );
  }

  /**
   * Delete a specific notification.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  deleteNotification(
    @Req() req: any,
    @Param() params: NotificationIdParamDto,
  ) {
    return this.notificationsService.deleteNotification(
      req.auth.user.id,
      params.id,
    );
  }

  /**
   * Delete all notifications belonging to the authenticated user.
   */
  @Delete()
  @HttpCode(HttpStatus.OK)
  deleteAllNotifications(@Req() req: any) {
    return this.notificationsService.deleteAllNotifications(
      req.auth.user.id,
    );
  }
}
