
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  NotificationStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import { CreateNotificationInput } from './interfaces/create-notification.interface';
import { GetNotificationsQueryDto } from './dto/get-notifications-query.dto';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Create a notification and outbox event atomically.
   */
  async createNotification(input: CreateNotificationInput) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const notification = await tx.notification.create({
          data: {
            userId: input.userId,
            type: input.type,
            title: input.title,
            message: input.message,
            priority: input.priority,
            referenceId: input.referenceId,
            referenceType: input.referenceType,
            metadata: input.metadata,
            deduplicationKey: input.deduplicationKey,
            expiresAt: input.expiresAt,
          },
        });

        await tx.outboxEvent.create({
          data: {
            eventType: 'NOTIFICATION_CREATED',
            aggregateId: notification.id,
            payload: {
              notificationId: notification.id,
              userId: notification.userId,
            },
          },
        });

        return notification;
      });
    } catch (error) {
      if (
        input.deduplicationKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingNotification =
          await this.prisma.notification.findUnique({
            where: {
              userId_deduplicationKey: {
                userId: input.userId,
                deduplicationKey: input.deduplicationKey,
              },
            },
          });

        if (existingNotification) {
          return existingNotification;
        }
      }

      throw error;
    }
  }

  /**
   * Get notifications with pagination and filters.
   */
  async getNotifications(
    userId: string,
    query: GetNotificationsQueryDto,
  ) {
    const {
      page,
      limit,
      status,
      type,
      priority,
    } = query;

    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(status && { status }),
      ...(type && { type }),
      ...(priority && { priority }),
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: new Date() } },
      ],
    };

    const [notifications, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
      }),

      this.prisma.notification.count({
        where,
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: notifications,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Get unread notification count.
   */
  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({
      where: {
        userId,
        status: NotificationStatus.UNREAD,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
    });
  }

  /**
   * Mark a notification as read.
   */
  async markAsRead(
    userId: string,
    notificationId: string,
  ) {
    const result = await this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId,
        status: NotificationStatus.UNREAD,
      },
      data: {
        status: NotificationStatus.READ,
        readAt: new Date(),
      },
    });

    if (result.count === 0) {
      const notification = await this.prisma.notification.findFirst({
        where: {
          id: notificationId,
          userId,
        },
      });

      if (!notification) {
        throw new NotFoundException('Notification not found.');
      }

      return notification;
    }

    return this.prisma.notification.findFirstOrThrow({
      where: {
        id: notificationId,
        userId,
      },
    });
  }

  /**
   * Mark all notifications as read.
   */
  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        status: NotificationStatus.UNREAD,
      },
      data: {
        status: NotificationStatus.READ,
        readAt: new Date(),
      },
    });

    return {
      updatedCount: result.count,
    };
  }

  /**
   * Delete one notification.
   */
  async deleteNotification(
    userId: string,
    notificationId: string,
  ) {
    const result = await this.prisma.notification.deleteMany({
      where: {
        id: notificationId,
        userId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Notification not found.');
    }

    return {
      message: 'Notification deleted successfully.',
    };
  }

  /**
   * Delete all notifications belonging to a user.
   */
  async deleteAllNotifications(userId: string) {
    const result = await this.prisma.notification.deleteMany({
      where: {
        userId,
      },
    });

    return {
      deletedCount: result.count,
    };
  }
}
