import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtTokenPayload } from '../auth/jwt.strategy';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/ws/notifications',
})
export class NotificationsGateway implements OnGatewayConnection {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server?: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket): void {
    const authToken =
      (client.handshake.auth?.token as string | undefined) ||
      client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!authToken) {
      client.disconnect();
      return;
    }

    try {
      const payload = this.jwtService.verify<JwtTokenPayload>(authToken, {
        secret: process.env.JWT_SECRET || 'projectx_dev_jwt_secret_change_in_prod',
      });
      void client.join(`user:${payload.sub}`);
    } catch {
      this.logger.warn('Rejected unauthenticated notification socket');
      client.disconnect();
    }
  }

  emitToUser(userId: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).emit('notification', payload);
  }
}
