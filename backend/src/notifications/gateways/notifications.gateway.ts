
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';

import { Inject, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { fromNodeHeaders } from 'better-auth/node';

import { BETTER_AUTH } from '../../auth/auth.module';
import { createAuth } from '../../auth/auth';

import {
  NOTIFICATIONS_NAMESPACE,
  NOTIFICATION_EVENTS,
  NOTIFICATION_ROOM_PREFIX,
} from '../notifications.constants';

@WebSocketGateway({
  namespace: NOTIFICATIONS_NAMESPACE,
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(
    @Inject(BETTER_AUTH)
    private readonly auth: ReturnType<typeof createAuth>,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const session = await this.auth.api.getSession({
        headers: fromNodeHeaders(client.request.headers),
      });

      if (!session) {
        client.disconnect(true);
        return;
      }

      const userId = session.user.id;
      const room = `${NOTIFICATION_ROOM_PREFIX}${userId}`;

      await client.join(room);

      client.data.userId = userId;

      this.logger.log(
        `User ${userId} connected to notifications gateway.`,
      );
    } catch (error) {
      this.logger.error(
        'Notification socket authentication failed.',
        error instanceof Error ? error.stack : String(error),
      );

      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = client.data.userId;

    if (userId) {
      this.logger.log(
        `User ${userId} disconnected from notifications gateway.`,
      );
    }
  }

  emitToUser(userId: string, notification: unknown): void {
    this.server
      .to(`${NOTIFICATION_ROOM_PREFIX}${userId}`)
      .emit(NOTIFICATION_EVENTS.NEW, notification);
  }

  emitUnreadCount(userId: string, count: number): void {
    this.server
      .to(`${NOTIFICATION_ROOM_PREFIX}${userId}`)
      .emit(NOTIFICATION_EVENTS.UNREAD_COUNT, { count });
  }

  emitNotificationRead(
    userId: string,
    notificationId: string,
  ): void {
    this.server
      .to(`${NOTIFICATION_ROOM_PREFIX}${userId}`)
      .emit(NOTIFICATION_EVENTS.READ, { notificationId });
  }

  emitAllNotificationsRead(userId: string): void {
    this.server
      .to(`${NOTIFICATION_ROOM_PREFIX}${userId}`)
      .emit(NOTIFICATION_EVENTS.READ_ALL);
  }

  emitNotificationDeleted(
    userId: string,
    notificationId: string,
  ): void {
    this.server
      .to(`${NOTIFICATION_ROOM_PREFIX}${userId}`)
      .emit(NOTIFICATION_EVENTS.DELETED, { notificationId });
  }
}
