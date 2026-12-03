import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { UserRole } from '@superapp/types';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  CurrentUser,
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
  Roles,
  RolesGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { SendNotificationDto } from './dto/notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('me')
  async myNotifications(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query() query: PaginationQueryDto,
  ) {
    const result = await this.notificationsService.listForUser(user.userId, query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('me/read-all')
  async markAllRead(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.notificationsService.markAllRead(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('me/:id/read')
  async markRead(@Param('id') id: string, @CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.notificationsService.markRead(id, user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard, PermissionsGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('notifications:send')
  @Post('dispatch')
  async dispatch(
    @Body() dto: SendNotificationDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.notificationsService.createNotification(dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }
}
