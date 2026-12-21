import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, or } from 'drizzle-orm';
import { AuthService, sanitizeUser } from '../auth/auth.service';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  connections,
  listings,
  personalProfiles,
  users,
} from '../database/schema';
import { CompleteOnboardingDto, UpdatePersonalProfileDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly authService: AuthService,
  ) {}

  async completeOnboarding(userId: string, dto: CompleteOnboardingDto) {
    await this.db
      .update(users)
      .set({
        roles: dto.roles,
        industry: dto.industry.trim(),
        primaryLocation: dto.primaryLocation.trim(),
        businessStage: dto.businessStage.trim(),
        interests: dto.interests ?? [],
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    return this.authService.buildUserBundle(userId);
  }

  async updatePersonalProfile(userId: string, dto: UpdatePersonalProfileDto) {
    const userUpdates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.roles !== undefined) userUpdates.roles = dto.roles;
    if (dto.primaryLocation !== undefined) {
      userUpdates.primaryLocation = dto.primaryLocation.trim();
    }
    if (dto.industry !== undefined) userUpdates.industry = dto.industry.trim();
    if (dto.businessStage !== undefined) {
      userUpdates.businessStage = dto.businessStage.trim();
    }

    if (Object.keys(userUpdates).length > 1) {
      await this.db.update(users).set(userUpdates).where(eq(users.id, userId));
    }

    const [existingPersonal] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, userId))
      .limit(1);

    if (!existingPersonal) {
      await this.db.insert(personalProfiles).values({
        userId,
        fullName: dto.fullName?.trim() || 'Business Member',
        avatarUrl: dto.avatarUrl?.trim() ?? null,
        headline: dto.headline?.trim() ?? null,
        skills: dto.skills ?? [],
        experienceYears: dto.experienceYears ?? 0,
        about: dto.about?.trim() ?? null,
        networkingPreferences: dto.networkingPreferences ?? [],
        contactPreference: dto.contactPreference ?? 'connections_or_enquiry',
      });
    } else {
      await this.db
        .update(personalProfiles)
        .set({
          fullName: dto.fullName !== undefined ? dto.fullName.trim() : existingPersonal.fullName,
          avatarUrl:
            dto.avatarUrl !== undefined ? dto.avatarUrl.trim() : existingPersonal.avatarUrl,
          headline: dto.headline !== undefined ? dto.headline.trim() : existingPersonal.headline,
          skills: dto.skills !== undefined ? dto.skills : existingPersonal.skills,
          experienceYears:
            dto.experienceYears !== undefined
              ? dto.experienceYears
              : existingPersonal.experienceYears,
          about: dto.about !== undefined ? dto.about.trim() : existingPersonal.about,
          networkingPreferences:
            dto.networkingPreferences !== undefined
              ? dto.networkingPreferences
              : existingPersonal.networkingPreferences,
          contactPreference:
            dto.contactPreference !== undefined
              ? dto.contactPreference
              : existingPersonal.contactPreference,
          updatedAt: new Date(),
        })
        .where(eq(personalProfiles.userId, userId));
    }

    return this.authService.buildUserBundle(userId);
  }

  async getPublicProfile(viewerUserId: string, targetUserId: string) {
    const [targetUser] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUser) {
      throw new NotFoundException('User not found');
    }

    const [personal] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, targetUserId))
      .limit(1);

    const [company] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.ownerId, targetUserId))
      .limit(1);

    const userListings = await this.db
      .select()
      .from(listings)
      .where(eq(listings.ownerId, targetUserId));

    let connectionStatus: 'self' | 'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'rejected' =
      viewerUserId === targetUserId ? 'self' : 'none';
    let connectionId: string | null = null;

    if (viewerUserId !== targetUserId) {
      const [conn] = await this.db
        .select()
        .from(connections)
        .where(
          or(
            and(
              eq(connections.requesterId, viewerUserId),
              eq(connections.recipientId, targetUserId),
            ),
            and(
              eq(connections.requesterId, targetUserId),
              eq(connections.recipientId, viewerUserId),
            ),
          ),
        )
        .limit(1);

      if (conn) {
        connectionId = conn.id;
        if (conn.status === 'accepted') {
          connectionStatus = 'accepted';
        } else if (conn.status === 'rejected') {
          connectionStatus = 'rejected';
        } else if (conn.requesterId === viewerUserId) {
          connectionStatus = 'pending_sent';
        } else {
          connectionStatus = 'pending_received';
        }
      }
    }

    const acceptedConnections = await this.db
      .select({ id: connections.id })
      .from(connections)
      .where(
        and(
          eq(connections.status, 'accepted'),
          or(
            eq(connections.requesterId, targetUserId),
            eq(connections.recipientId, targetUserId),
          ),
        ),
      );

    return {
      user: sanitizeUser(targetUser),
      personalProfile: personal ?? null,
      companyProfile: company ?? null,
      listings: userListings,
      connectionsCount: acceptedConnections.length,
      connectionStatus,
      connectionId,
    };
  }
}
