import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { NotificationChannel } from '@prisma/client';
import type { Request } from 'express';
import { AuditService } from '../../common/audit/audit.module';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.module';
import type { SendNotificationDto } from './dto/notifications.dto';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private ensureDb() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for notifications');
    }
  }

  async listForUser(userId: string, query?: PaginationQueryDto) {
    this.ensureDb();
    const { page, limit, skip, sortOrder } = normalizePagination(query);
    const [total, items] = await Promise.all([
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
      }),
    ]);
    return buildPaginatedResult(items, total, page, limit);
  }

  async markRead(id: string, userId: string) {
    this.ensureDb();
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string) {
    this.ensureDb();
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { markedCount: result.count };
  }

  async createNotification(dto: SendNotificationDto, actorId?: string, req?: Request) {
    this.ensureDb();
    const created = await this.prisma.notification.create({
      data: {
        userId: dto.userId,
        title: dto.title,
        body: dto.body,
        channel: dto.channel ?? NotificationChannel.IN_APP,
      },
    });

    if (actorId) {
      await this.auditService.logFromRequest(
        req,
        actorId,
        'NOTIFICATION_DISPATCHED',
        'Notification',
        created.id,
        { recipientId: dto.userId, channel: created.channel },
      );
    }

    return created;
  }
}
