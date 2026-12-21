import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  connections,
  deviceTokens,
  notifications,
  personalProfiles,
} from '../database/schema';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly gateway: NotificationsGateway,
  ) {}

  async create(input: {
    userId: string;
    actorId?: string | null;
    type: string;
    title: string;
    body: string;
    referenceId?: string | null;
  }) {
    const [created] = await this.db
      .insert(notifications)
      .values({
        userId: input.userId,
        actorId: input.actorId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        referenceId: input.referenceId ?? null,
      })
      .returning();

    this.gateway.emitToUser(input.userId, created);
    void this.sendPushToUser(input.userId, {
      title: input.title,
      body: input.body,
      data: {
        type: input.type,
        notificationId: created.id,
        referenceId: input.referenceId ?? '',
      },
    });

    return created;
  }

  async registerDeviceToken(userId: string, token: string, platform = 'android') {
    const cleanToken = token.trim();
    const [existing] = await this.db
      .select()
      .from(deviceTokens)
      .where(eq(deviceTokens.token, cleanToken))
      .limit(1);

    if (existing) {
      const [updated] = await this.db
        .update(deviceTokens)
        .set({ userId, platform, updatedAt: new Date() })
        .where(eq(deviceTokens.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await this.db
      .insert(deviceTokens)
      .values({ userId, token: cleanToken, platform })
      .returning();
    return created;
  }

  async removeDeviceToken(userId: string, token: string) {
    await this.db
      .delete(deviceTokens)
      .where(and(eq(deviceTokens.userId, userId), eq(deviceTokens.token, token.trim())));
    return { removed: true };
  }

  async sendPushToUser(
    userId: string,
    payload: { title: string; body: string; data?: Record<string, string> },
  ): Promise<void> {
    const tokens = await this.db
      .select()
      .from(deviceTokens)
      .where(eq(deviceTokens.userId, userId));

    if (tokens.length === 0) return;

    const fcmServerKey = process.env.FCM_SERVER_KEY?.trim();
    if (!fcmServerKey || process.env.NODE_ENV === 'test') {
      return;
    }

    for (const row of tokens) {
      try {
        await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `key=${fcmServerKey}`,
          },
          body: JSON.stringify({
            to: row.token,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: payload.data ?? {},
          }),
        });
      } catch (err) {
        this.logger.warn(`FCM push delivery error: ${String(err)}`);
      }
    }
  }

  async listForUser(userId: string) {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);

    const actorIds = [
      ...new Set(rows.map((r) => r.actorId).filter((id): id is string => Boolean(id))),
    ];
    const connRefIds = rows
      .filter((r) => r.type === 'connection_request' && r.referenceId)
      .map((r) => r.referenceId as string);

    const [actors, companies, connRows] = await Promise.all([
      actorIds.length > 0
        ? this.db
            .select()
            .from(personalProfiles)
            .where(inArray(personalProfiles.userId, actorIds))
        : Promise.resolve([]),
      actorIds.length > 0
        ? this.db
            .select()
            .from(companyProfiles)
            .where(inArray(companyProfiles.ownerId, actorIds))
        : Promise.resolve([]),
      connRefIds.length > 0
        ? this.db.select().from(connections).where(inArray(connections.id, connRefIds))
        : Promise.resolve([]),
    ]);

    const actorMap = new Map(actors.map((a) => [a.userId, a]));
    const companyMap = new Map(companies.map((c) => [c.ownerId, c]));
    const connMap = new Map(connRows.map((c) => [c.id, c]));

    const items = rows.map((row) => {
      const actor = row.actorId ? actorMap.get(row.actorId) : null;
      const company = row.actorId ? companyMap.get(row.actorId) : null;
      const conn =
        row.type === 'connection_request' && row.referenceId
          ? connMap.get(row.referenceId)
          : null;
      return {
        ...row,
        actorName: actor?.fullName ?? 'Business Member',
        actorCompany: company?.companyName ?? null,
        connectionStatus: conn?.status ?? null,
      };
    });

    return {
      items,
      unreadCount: items.filter((i) => !i.isRead).length,
    };
  }

  async markAllRead(userId: string) {
    await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return { success: true };
  }
}
