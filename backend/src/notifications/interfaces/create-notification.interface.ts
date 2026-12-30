
import {
  NotificationPriority,
  NotificationType,
  Prisma,
} from '@prisma/client';

export interface CreateNotificationInput {
  userId: string;

  type: NotificationType;

  title: string;

  message: string;

  priority?: NotificationPriority;

  referenceId?: string;

  referenceType?: string;

  metadata?: Prisma.InputJsonValue;

  deduplicationKey?: string;

  expiresAt?: Date;
}
