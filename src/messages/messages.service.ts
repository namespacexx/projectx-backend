import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  connections,
  conversations,
  enquiries,
  messages,
  personalProfiles,
  users,
} from '../database/schema';
import { SendMessageDto, StartConversationDto } from './messages.dto';
import { MessagesGateway } from './messages.gateway';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class MessagesService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly gateway: MessagesGateway,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async ensureCanMessage(userId: string, peerUserId: string) {
    if (userId === peerUserId) {
      throw new BadRequestException('Cannot message yourself');
    }

    const [peerUser] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, peerUserId))
      .limit(1);

    if (!peerUser) {
      throw new NotFoundException('Recipient user not found');
    }

    const [peerProfile] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, peerUserId))
      .limit(1);

    const pref = peerProfile?.contactPreference ?? 'connections_or_enquiry';
    if (pref === 'everyone') {
      return;
    }

    const [acceptedConn] = await this.db
      .select({ id: connections.id })
      .from(connections)
      .where(
        and(
          eq(connections.status, 'accepted'),
          or(
            and(
              eq(connections.requesterId, userId),
              eq(connections.recipientId, peerUserId),
            ),
            and(
              eq(connections.requesterId, peerUserId),
              eq(connections.recipientId, userId),
            ),
          ),
        ),
      )
      .limit(1);

    if (acceptedConn) {
      return;
    }

    if (pref === 'connections_or_enquiry') {
      const [enquiryPair] = await this.db
        .select({ id: enquiries.id })
        .from(enquiries)
        .where(
          or(
            and(eq(enquiries.buyerId, userId), eq(enquiries.sellerId, peerUserId)),
            and(eq(enquiries.buyerId, peerUserId), eq(enquiries.sellerId, userId)),
          ),
        )
        .limit(1);

      if (enquiryPair) {
        return;
      }
    }

    throw new ForbiddenException(
      'This member only accepts messages from accepted connections or active enquiries',
    );
  }

  async startOrGetConversation(userId: string, dto: StartConversationDto) {
    await this.ensureCanMessage(userId, dto.peerUserId);

    const [existing] = await this.db
      .select()
      .from(conversations)
      .where(
        or(
          and(
            eq(conversations.participantOneId, userId),
            eq(conversations.participantTwoId, dto.peerUserId),
          ),
          and(
            eq(conversations.participantOneId, dto.peerUserId),
            eq(conversations.participantTwoId, userId),
          ),
        ),
      )
      .limit(1);

    if (existing) {
      return existing;
    }

    const [created] = await this.db
      .insert(conversations)
      .values({
        participantOneId: userId,
        participantTwoId: dto.peerUserId,
        enquiryId: dto.enquiryId ?? null,
      })
      .returning();

    return created;
  }

  async listConversations(userId: string) {
    const convs = await this.db
      .select()
      .from(conversations)
      .where(
        or(
          eq(conversations.participantOneId, userId),
          eq(conversations.participantTwoId, userId),
        ),
      )
      .orderBy(desc(conversations.lastMessageAt), desc(conversations.createdAt));

    if (convs.length === 0) return [];

    const peerIds = [
      ...new Set(
        convs.map((c) =>
          c.participantOneId === userId ? c.participantTwoId : c.participantOneId,
        ),
      ),
    ];
    const convIds = convs.map((c) => c.id);

    const [profiles, companies, unreadRows] = await Promise.all([
      this.db
        .select()
        .from(personalProfiles)
        .where(inArray(personalProfiles.userId, peerIds)),
      this.db
        .select()
        .from(companyProfiles)
        .where(inArray(companyProfiles.ownerId, peerIds)),
      this.db
        .select({ conversationId: messages.conversationId })
        .from(messages)
        .where(
          and(
            inArray(messages.conversationId, convIds),
            ne(messages.senderId, userId),
            eq(messages.isRead, false),
          ),
        ),
    ]);

    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    const companyMap = new Map(companies.map((c) => [c.ownerId, c]));
    const unreadCountMap = new Map<string, number>();
    for (const row of unreadRows) {
      unreadCountMap.set(
        row.conversationId,
        (unreadCountMap.get(row.conversationId) ?? 0) + 1,
      );
    }

    return convs.map((c) => {
      const peerId =
        c.participantOneId === userId ? c.participantTwoId : c.participantOneId;
      const peerProfile = profileMap.get(peerId);
      const peerCompany = companyMap.get(peerId);
      return {
        ...c,
        peerUserId: peerId,
        peerName: peerProfile?.fullName ?? 'Business Member',
        peerHeadline: peerProfile?.headline ?? null,
        peerCompanyName: peerCompany?.companyName ?? null,
        peerVerificationStatus: peerCompany?.verificationStatus ?? 'unverified',
        unreadCount: unreadCountMap.get(c.id) ?? 0,
      };
    });
  }

  async getConversationMessages(userId: string, conversationId: string) {
    const [conv] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);

    if (!conv) {
      throw new NotFoundException('Conversation not found');
    }

    if (conv.participantOneId !== userId && conv.participantTwoId !== userId) {
      throw new ForbiddenException('You are not part of this conversation');
    }

    await this.db
      .update(messages)
      .set({ isRead: true })
      .where(
        and(
          eq(messages.conversationId, conversationId),
          ne(messages.senderId, userId),
          eq(messages.isRead, false),
        ),
      );

    const messageRows = await this.db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));

    const peerId =
      conv.participantOneId === userId ? conv.participantTwoId : conv.participantOneId;
    const [peerProfile] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, peerId))
      .limit(1);
    const [peerCompany] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.ownerId, peerId))
      .limit(1);

    return {
      conversation: conv,
      peer: {
        userId: peerId,
        fullName: peerProfile?.fullName ?? 'Business Member',
        headline: peerProfile?.headline ?? null,
        companyName: peerCompany?.companyName ?? null,
      },
      messages: messageRows,
    };
  }

  async sendMessage(userId: string, conversationId: string, dto: SendMessageDto) {
    const [conv] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);

    if (!conv) {
      throw new NotFoundException('Conversation not found');
    }

    if (conv.participantOneId !== userId && conv.participantTwoId !== userId) {
      throw new ForbiddenException('You are not part of this conversation');
    }

    const now = new Date();
    const body = dto.body.trim();

    if (containsContactDetails(body)) {
      throw new BadRequestException(
        'Sharing phone numbers, email addresses, or external contact links is not allowed in chat.',
      );
    }

    const [created] = await this.db
      .insert(messages)
      .values({
        conversationId,
        senderId: userId,
        body,
        isRead: false,
      })
      .returning();

    await this.db
      .update(conversations)
      .set({
        lastMessageText: body,
        lastMessageAt: now,
      })
      .where(eq(conversations.id, conversationId));

    const recipientId =
      conv.participantOneId === userId ? conv.participantTwoId : conv.participantOneId;
    this.gateway.emitNewMessage(recipientId, created);

    const [senderProfile] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, userId))
      .limit(1);

    void this.notificationsService.sendPushToUser(recipientId, {
      title: senderProfile?.fullName ?? 'New Business Message',
      body: body.length > 90 ? `${body.slice(0, 87)}...` : body,
      data: { type: 'chat_message', conversationId },
    });

    return created;
  }
}

function containsContactDetails(text: string): boolean {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  if (emailRegex.test(text)) {
    return true;
  }

  const externalLinkRegex =
    /(?:wa\.me\/|t\.me\/|whatsapp\.com|instagram\.com|facebook\.com|linkedin\.com\/in\/|mailto:|tel:)/i;
  if (externalLinkRegex.test(text)) {
    return true;
  }

  const phoneCandidates = text.match(/(?:\+?\d[\d\s\-().]{6,}\d)/g) ?? [];
  for (const candidate of phoneCandidates) {
    const digitsOnly = candidate.replace(/\D/g, '');
    if (digitsOnly.length >= 8) {
      return true;
    }
  }

  return false;
}
