import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { sanitizeUser } from '../auth/auth.service';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  connections,
  personalProfiles,
  users,
} from '../database/schema';
import { SendConnectionDto } from './connections.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ConnectionsService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async hydrateUsers(userIds: string[]) {
    if (userIds.length === 0) return new Map<string, Record<string, unknown>>();
    const uniqueIds = [...new Set(userIds)];

    const [userRows, personalRows, companyRows] = await Promise.all([
      this.db.select().from(users).where(inArray(users.id, uniqueIds)),
      this.db
        .select()
        .from(personalProfiles)
        .where(inArray(personalProfiles.userId, uniqueIds)),
      this.db
        .select()
        .from(companyProfiles)
        .where(inArray(companyProfiles.ownerId, uniqueIds)),
    ]);

    const personalMap = new Map(personalRows.map((p) => [p.userId, p]));
    const companyMap = new Map(companyRows.map((c) => [c.ownerId, c]));

    const result = new Map<string, Record<string, unknown>>();
    for (const u of userRows) {
      result.set(u.id, {
        user: sanitizeUser(u),
        personalProfile: personalMap.get(u.id) ?? null,
        companyProfile: companyMap.get(u.id) ?? null,
      });
    }
    return result;
  }

  async sendRequest(requesterId: string, dto: SendConnectionDto) {
    if (requesterId === dto.recipientId) {
      throw new BadRequestException('Cannot connect with yourself');
    }

    const [recipient] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, dto.recipientId))
      .limit(1);

    if (!recipient) {
      throw new NotFoundException('Recipient user not found');
    }

    const [existing] = await this.db
      .select()
      .from(connections)
      .where(
        or(
          and(
            eq(connections.requesterId, requesterId),
            eq(connections.recipientId, dto.recipientId),
          ),
          and(
            eq(connections.requesterId, dto.recipientId),
            eq(connections.recipientId, requesterId),
          ),
        ),
      )
      .limit(1);

    if (existing) {
      if (existing.status === 'accepted') {
        throw new ConflictException('You are already connected');
      }
      if (existing.status === 'pending') {
        throw new ConflictException('A connection request is already pending');
      }
      const [reopened] = await this.db
        .update(connections)
        .set({
          requesterId,
          recipientId: dto.recipientId,
          status: 'pending',
          note: dto.note?.trim() ?? null,
          updatedAt: new Date(),
        })
        .where(eq(connections.id, existing.id))
        .returning();
      return reopened;
    }

    const [created] = await this.db
      .insert(connections)
      .values({
        requesterId,
        recipientId: dto.recipientId,
        status: 'pending',
        note: dto.note?.trim() ?? null,
      })
      .returning();

    const [requesterProfile] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, requesterId))
      .limit(1);

    await this.notificationsService.create({
      userId: dto.recipientId,
      actorId: requesterId,
      type: 'connection_request',
      title: 'New Connection Request',
      body: `${requesterProfile?.fullName ?? 'A business member'} sent you a connection request.`,
      referenceId: created.id,
    });

    return created;
  }

  async respondToRequest(
    userId: string,
    connectionId: string,
    decision: 'accepted' | 'rejected',
  ) {
    const [existing] = await this.db
      .select()
      .from(connections)
      .where(eq(connections.id, connectionId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Connection request not found');
    }

    if (existing.recipientId !== userId) {
      throw new ForbiddenException('Only the recipient can respond to this request');
    }

    const [updated] = await this.db
      .update(connections)
      .set({
        status: decision,
        updatedAt: new Date(),
      })
      .where(eq(connections.id, connectionId))
      .returning();

    if (decision === 'accepted') {
      const [recipientProfile] = await this.db
        .select()
        .from(personalProfiles)
        .where(eq(personalProfiles.userId, userId))
        .limit(1);

      await this.notificationsService.create({
        userId: existing.requesterId,
        actorId: userId,
        type: 'connection_accepted',
        title: 'Connection Accepted',
        body: `${recipientProfile?.fullName ?? 'A member'} accepted your connection request.`,
        referenceId: updated.id,
      });
    }

    return updated;
  }

  async getMyNetwork(userId: string) {
    const rows = await this.db
      .select()
      .from(connections)
      .where(
        or(
          eq(connections.requesterId, userId),
          eq(connections.recipientId, userId),
        ),
      )
      .orderBy(desc(connections.updatedAt));

    const otherIds = rows.map((r) =>
      r.requesterId === userId ? r.recipientId : r.requesterId,
    );
    const hydrated = await this.hydrateUsers(otherIds);

    const accepted = [];
    const incomingPending = [];
    const outgoingPending = [];

    for (const row of rows) {
      const peerId = row.requesterId === userId ? row.recipientId : row.requesterId;
      const peer = hydrated.get(peerId) ?? null;
      const item = {
        connectionId: row.id,
        status: row.status,
        note: row.note,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        peer,
      };

      if (row.status === 'accepted') {
        accepted.push(item);
      } else if (row.status === 'pending' && row.recipientId === userId) {
        incomingPending.push(item);
      } else if (row.status === 'pending' && row.requesterId === userId) {
        outgoingPending.push(item);
      }
    }

    return {
      accepted,
      incomingPending,
      outgoingPending,
      counts: {
        connections: accepted.length,
        incomingRequests: incomingPending.length,
        outgoingRequests: outgoingPending.length,
      },
    };
  }
}
