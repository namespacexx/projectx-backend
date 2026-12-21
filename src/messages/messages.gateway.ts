import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtTokenPayload } from '../auth/jwt.strategy';

interface TypingPayload {
  conversationId: string;
  recipientId: string;
  isTyping: boolean;
}

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/ws/messages',
})
export class MessagesGateway implements OnGatewayConnection {
  private readonly logger = new Logger(MessagesGateway.name);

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
      client.data.userId = payload.sub;
      void client.join(`user:${payload.sub}`);
    } catch {
      this.logger.warn('Rejected unauthenticated WebSocket connection');
      client.disconnect();
    }
  }

  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: TypingPayload,
  ): void {
    const senderId = client.data?.userId as string | undefined;
    if (!senderId || !payload?.recipientId || !payload?.conversationId) {
      return;
    }
    this.server?.to(`user:${payload.recipientId}`).emit('peer_typing', {
      conversationId: payload.conversationId,
      userId: senderId,
      isTyping: Boolean(payload.isTyping),
    });
  }

  emitNewMessage(recipientUserId: string, payload: unknown): void {
    this.server?.to(`user:${recipientUserId}`).emit('new_message', payload);
  }
}
