import { Inject, Injectable } from '@nestjs/common';
import { desc, eq, ne, or } from 'drizzle-orm';
import { AuthService, sanitizeUser } from '../auth/auth.service';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  connections,
  conversations,
  enquiries,
  listings,
  messages,
  personalProfiles,
  users,
} from '../database/schema';

@Injectable()
export class DiscoveryService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly authService: AuthService,
  ) {}

  private async getDirectoryPeople(viewerUserId: string) {
    const [allUsers, allProfiles, allCompanies, myConnections] = await Promise.all([
      this.db.select().from(users).where(ne(users.id, viewerUserId)),
      this.db.select().from(personalProfiles),
      this.db.select().from(companyProfiles),
      this.db
        .select()
        .from(connections)
        .where(
          or(
            eq(connections.requesterId, viewerUserId),
            eq(connections.recipientId, viewerUserId),
          ),
        ),
    ]);

    const profileMap = new Map(allProfiles.map((p) => [p.userId, p]));
    const companyMap = new Map(allCompanies.map((c) => [c.ownerId, c]));
    const connStatusMap = new Map<string, string>();
    for (const c of myConnections) {
      const peerId = c.requesterId === viewerUserId ? c.recipientId : c.requesterId;
      if (c.status === 'accepted') {
        connStatusMap.set(peerId, 'accepted');
      } else if (c.status === 'pending') {
        connStatusMap.set(
          peerId,
          c.requesterId === viewerUserId ? 'pending_sent' : 'pending_received',
        );
      } else {
        connStatusMap.set(peerId, c.status);
      }
    }

    return allUsers.map((u) => ({
      user: sanitizeUser(u),
      personalProfile: profileMap.get(u.id) ?? null,
      companyProfile: companyMap.get(u.id) ?? null,
      connectionStatus: connStatusMap.get(u.id) ?? 'none',
    }));
  }

  async getHomeDashboard(userId: string) {
    const userBundle = await this.authService.buildUserBundle(userId);
    const currentIndustry = userBundle.user.industry?.toLowerCase() ?? '';
    const currentLocation = userBundle.user.primaryLocation?.toLowerCase() ?? '';

    const [directory, allCompanies, recentListingsRows, myConnections, receivedEnquiries, userConvs] =
      await Promise.all([
        this.getDirectoryPeople(userId),
        this.db.select().from(companyProfiles).orderBy(desc(companyProfiles.createdAt)),
        this.db.select().from(listings).orderBy(desc(listings.createdAt)).limit(10),
        this.db
          .select()
          .from(connections)
          .where(
            or(
              eq(connections.requesterId, userId),
              eq(connections.recipientId, userId),
            ),
          ),
        this.db.select().from(enquiries).where(eq(enquiries.sellerId, userId)),
        this.db
          .select()
          .from(conversations)
          .where(
            or(
              eq(conversations.participantOneId, userId),
              eq(conversations.participantTwoId, userId),
            ),
          ),
      ]);

    // Score suggested connections by industry + location match, prioritizing non-connected users.
    const suggestedConnections = [...directory]
      .filter((item) => item.connectionStatus !== 'accepted')
      .sort((a, b) => {
        const score = (item: (typeof directory)[number]) => {
          let s = 0;
          if (
            currentIndustry &&
            item.user.industry?.toLowerCase().includes(currentIndustry)
          ) {
            s += 3;
          }
          if (
            currentLocation &&
            item.user.primaryLocation
              ?.toLowerCase()
              .includes(currentLocation.split(',')[0])
          ) {
            s += 2;
          }
          if (item.companyProfile?.verificationStatus === 'verified') {
            s += 1;
          }
          return s;
        };
        return score(b) - score(a);
      })
      .slice(0, 6);

    const featuredBusinesses = [...allCompanies]
      .filter((c) => c.ownerId !== userId)
      .sort((a, b) => {
        const rank = (status: string) =>
          status === 'verified' ? 2 : status === 'pending' ? 1 : 0;
        return rank(b.verificationStatus) - rank(a.verificationStatus);
      })
      .slice(0, 6);

    const companyMap = new Map(allCompanies.map((c) => [c.id, c]));
    const recentListings = recentListingsRows.map((l) => ({
      ...l,
      company: companyMap.get(l.companyId) ?? null,
    }));

    let unreadMessagesCount = 0;
    if (userConvs.length > 0) {
      const convIds = userConvs.map((c) => c.id);
      const allUnread = await this.db
        .select({ senderId: messages.senderId, conversationId: messages.conversationId })
        .from(messages)
        .where(eq(messages.isRead, false));
      unreadMessagesCount = allUnread.filter(
        (m) => convIds.includes(m.conversationId) && m.senderId !== userId,
      ).length;
    }

    return {
      ...userBundle,
      stats: {
        connectionsCount: myConnections.filter((c) => c.status === 'accepted').length,
        pendingRequestsCount: myConnections.filter(
          (c) => c.status === 'pending' && c.recipientId === userId,
        ).length,
        receivedEnquiriesCount: receivedEnquiries.length,
        unreadMessagesCount,
      },
      suggestedConnections,
      featuredBusinesses,
      recentListings,
    };
  }

  async searchEcosystem(
    userId: string,
    filters: { q?: string; role?: string; industry?: string; location?: string },
  ) {
    const q = filters.q?.trim().toLowerCase() ?? '';
    const role = filters.role?.trim().toLowerCase() ?? '';
    const industry = filters.industry?.trim().toLowerCase() ?? '';
    const location = filters.location?.trim().toLowerCase() ?? '';

    const [directory, allCompanies, allListings] = await Promise.all([
      this.getDirectoryPeople(userId),
      this.db.select().from(companyProfiles).orderBy(desc(companyProfiles.createdAt)),
      this.db.select().from(listings).orderBy(desc(listings.createdAt)),
    ]);

    const people = directory.filter((item) => {
      const matchesQ =
        !q ||
        (item.personalProfile?.fullName ?? '').toLowerCase().includes(q) ||
        (item.personalProfile?.headline ?? '').toLowerCase().includes(q) ||
        (item.personalProfile?.skills ?? []).some((s) => s.toLowerCase().includes(q)) ||
        (item.companyProfile?.companyName ?? '').toLowerCase().includes(q) ||
        (item.user.industry ?? '').toLowerCase().includes(q) ||
        (item.user.primaryLocation ?? '').toLowerCase().includes(q);
      const matchesRole =
        !role || item.user.roles.some((r) => r.toLowerCase().includes(role));
      const matchesIndustry =
        !industry || (item.user.industry ?? '').toLowerCase().includes(industry);
      const matchesLocation =
        !location ||
        (item.user.primaryLocation ?? '').toLowerCase().includes(location);
      return matchesQ && matchesRole && matchesIndustry && matchesLocation;
    });

    const businesses = allCompanies.filter((c) => {
      const matchesQ =
        !q ||
        c.companyName.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        (c.category ?? '').toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q);
      const matchesIndustry = !industry || c.industry.toLowerCase().includes(industry);
      const matchesLocation = !location || c.location.toLowerCase().includes(location);
      return matchesQ && matchesIndustry && matchesLocation;
    });

    const companyMap = new Map(allCompanies.map((c) => [c.id, c]));
    const matchedListings = allListings
      .filter((l) => {
        const matchesQ =
          !q ||
          l.title.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          l.location.toLowerCase().includes(q);
        const matchesIndustry =
          !industry || l.category.toLowerCase().includes(industry);
        const matchesLocation = !location || l.location.toLowerCase().includes(location);
        return matchesQ && matchesIndustry && matchesLocation;
      })
      .map((l) => ({
        ...l,
        company: companyMap.get(l.companyId) ?? null,
      }));

    return {
      people,
      businesses,
      listings: matchedListings,
    };
  }
}
