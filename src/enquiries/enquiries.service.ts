import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  conversations,
  enquiries,
  listings,
  messages,
  personalProfiles,
} from '../database/schema';
import { CreateEnquiryDto, UpdateEnquiryStatusDto } from './enquiries.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class EnquiriesService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async hydrateEnquiries(rows: Array<typeof enquiries.$inferSelect>) {
    if (rows.length === 0) return [];
    const companyIds = [...new Set(rows.map((r) => r.companyId))];
    const userIds = [...new Set(rows.flatMap((r) => [r.buyerId, r.sellerId]))];
    const listingIds = [
      ...new Set(rows.map((r) => r.listingId).filter((id): id is string => Boolean(id))),
    ];

    const [companies, people, listingRows] = await Promise.all([
      this.db.select().from(companyProfiles).where(inArray(companyProfiles.id, companyIds)),
      this.db.select().from(personalProfiles).where(inArray(personalProfiles.userId, userIds)),
      listingIds.length > 0
        ? this.db.select().from(listings).where(inArray(listings.id, listingIds))
        : Promise.resolve([]),
    ]);

    const companyMap = new Map(companies.map((c) => [c.id, c]));
    const personMap = new Map(people.map((p) => [p.userId, p]));
    const listingMap = new Map(listingRows.map((l) => [l.id, l]));

    return rows.map((row) => ({
      ...row,
      company: companyMap.get(row.companyId) ?? null,
      listing: row.listingId ? (listingMap.get(row.listingId) ?? null) : null,
      buyerName: personMap.get(row.buyerId)?.fullName ?? 'Buyer',
      sellerName: personMap.get(row.sellerId)?.fullName ?? 'Seller',
    }));
  }

  async createEnquiry(buyerId: string, dto: CreateEnquiryDto) {
    let targetCompanyId = dto.companyId;
    let targetSellerId: string | undefined;

    if (dto.listingId) {
      const [listing] = await this.db
        .select()
        .from(listings)
        .where(eq(listings.id, dto.listingId))
        .limit(1);
      if (!listing) {
        throw new NotFoundException('Listing not found');
      }
      targetCompanyId = listing.companyId;
      targetSellerId = listing.ownerId;
    } else if (targetCompanyId) {
      const [company] = await this.db
        .select()
        .from(companyProfiles)
        .where(eq(companyProfiles.id, targetCompanyId))
        .limit(1);
      if (!company) {
        throw new NotFoundException('Company not found');
      }
      targetSellerId = company.ownerId;
    } else {
      throw new BadRequestException('Either listingId or companyId is required');
    }

    if (!targetCompanyId || !targetSellerId) {
      throw new BadRequestException('Unable to resolve target business');
    }

    if (targetSellerId === buyerId) {
      throw new BadRequestException('You cannot send an enquiry to your own business');
    }

    const [created] = await this.db
      .insert(enquiries)
      .values({
        listingId: dto.listingId ?? null,
        companyId: targetCompanyId,
        buyerId,
        sellerId: targetSellerId,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        requiredQuantity: dto.requiredQuantity?.trim() ?? null,
        deliveryLocation: dto.deliveryLocation?.trim() ?? null,
        status: 'pending',
      })
      .returning();

    // Ensure a direct conversation exists so buyer and seller can immediately chat.
    const [existingConv] = await this.db
      .select()
      .from(conversations)
      .where(
        or(
          and(
            eq(conversations.participantOneId, buyerId),
            eq(conversations.participantTwoId, targetSellerId),
          ),
          and(
            eq(conversations.participantOneId, targetSellerId),
            eq(conversations.participantTwoId, buyerId),
          ),
        ),
      )
      .limit(1);

    if (!existingConv) {
      const [conv] = await this.db
        .insert(conversations)
        .values({
          participantOneId: buyerId,
          participantTwoId: targetSellerId,
          enquiryId: created.id,
          lastMessageText: `Enquiry: ${created.subject}`,
          lastMessageAt: new Date(),
        })
        .returning();

      await this.db.insert(messages).values({
        conversationId: conv.id,
        senderId: buyerId,
        body: `[Enquiry: ${created.subject}]\n${created.message}`,
        isRead: false,
      });
    }

    const [hydrated] = await this.hydrateEnquiries([created]);
    await this.notificationsService.create({
      userId: targetSellerId,
      actorId: buyerId,
      type: 'enquiry_received',
      title: 'New Business Enquiry',
      body: `${hydrated.buyerName} sent an enquiry: ${created.subject}`,
      referenceId: created.id,
    });

    return hydrated;
  }

  async getMyEnquiries(userId: string) {
    const [receivedRows, sentRows] = await Promise.all([
      this.db
        .select()
        .from(enquiries)
        .where(eq(enquiries.sellerId, userId))
        .orderBy(desc(enquiries.createdAt)),
      this.db
        .select()
        .from(enquiries)
        .where(eq(enquiries.buyerId, userId))
        .orderBy(desc(enquiries.createdAt)),
    ]);

    const [received, sent] = await Promise.all([
      this.hydrateEnquiries(receivedRows),
      this.hydrateEnquiries(sentRows),
    ]);

    return {
      received,
      sent,
      counts: {
        received: received.length,
        sent: sent.length,
        pendingReceived: received.filter((e) => e.status === 'pending').length,
      },
    };
  }

  async updateStatus(
    userId: string,
    enquiryId: string,
    dto: UpdateEnquiryStatusDto,
  ) {
    const [existing] = await this.db
      .select()
      .from(enquiries)
      .where(eq(enquiries.id, enquiryId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Enquiry not found');
    }

    if (existing.sellerId !== userId && existing.buyerId !== userId) {
      throw new ForbiddenException('Not authorized to update this enquiry');
    }

    if (existing.buyerId === userId && dto.status !== 'closed') {
      throw new ForbiddenException('Buyers can only mark an enquiry as closed');
    }

    const [updated] = await this.db
      .update(enquiries)
      .set({
        status: dto.status,
        sellerReply:
          dto.sellerReply !== undefined && existing.sellerId === userId
            ? dto.sellerReply.trim()
            : existing.sellerReply,
        updatedAt: new Date(),
      })
      .where(eq(enquiries.id, enquiryId))
      .returning();

    const [hydrated] = await this.hydrateEnquiries([updated]);
    if (existing.sellerId === userId) {
      await this.notificationsService.create({
        userId: existing.buyerId,
        actorId: userId,
        type: 'enquiry_updated',
        title: `Enquiry ${dto.status}`,
        body: `${hydrated.sellerName} updated your enquiry "${existing.subject}" to ${dto.status}.`,
        referenceId: updated.id,
      });
    }
    return hydrated;
  }
}
