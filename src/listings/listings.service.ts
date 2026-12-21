import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, gte, ilike, inArray, lte, or } from 'drizzle-orm';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import { companyProfiles, listings, personalProfiles } from '../database/schema';
import { CreateListingDto } from './listings.dto';

@Injectable()
export class ListingsService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: AppDatabase) {}

  private async hydrateListings(rows: Array<typeof listings.$inferSelect>) {
    if (rows.length === 0) return [];
    const companyIds = [...new Set(rows.map((r) => r.companyId))];
    const ownerIds = [...new Set(rows.map((r) => r.ownerId))];

    const [companies, owners] = await Promise.all([
      this.db
        .select()
        .from(companyProfiles)
        .where(inArray(companyProfiles.id, companyIds)),
      this.db
        .select()
        .from(personalProfiles)
        .where(inArray(personalProfiles.userId, ownerIds)),
    ]);

    const companyMap = new Map(companies.map((c) => [c.id, c]));
    const ownerMap = new Map(owners.map((o) => [o.userId, o]));

    return rows.map((row) => ({
      ...row,
      company: companyMap.get(row.companyId) ?? null,
      ownerName: ownerMap.get(row.ownerId)?.fullName ?? 'Business Member',
    }));
  }

  async createListing(userId: string, dto: CreateListingDto) {
    const [company] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.ownerId, userId))
      .limit(1);

    if (!company) {
      throw new BadRequestException(
        'Please create your Company Profile before posting a B2B listing',
      );
    }

    const [created] = await this.db
      .insert(listings)
      .values({
        companyId: company.id,
        ownerId: userId,
        title: dto.title.trim(),
        description: dto.description.trim(),
        category: dto.category.trim(),
        listingType: dto.listingType ?? 'product',
        priceMin: dto.priceMin ?? null,
        priceMax: dto.priceMax ?? null,
        currency: 'INR',
        unit: dto.unit?.trim() || 'unit',
        moq: dto.moq?.trim() ?? null,
        availableQuantity: dto.availableQuantity?.trim() ?? null,
        supplyCapacity: dto.supplyCapacity?.trim() ?? null,
        location: dto.location?.trim() || company.location,
        deliveryAvailable: dto.deliveryAvailable ?? true,
        exportAvailable: dto.exportAvailable ?? false,
        specifications: dto.specifications ?? {},
        images: dto.images ?? [],
      })
      .returning();

    const [hydrated] = await this.hydrateListings([created]);
    return hydrated;
  }

  async listListings(filters?: {
    q?: string;
    category?: string;
    location?: string;
    listingType?: string;
    exportOnly?: boolean;
    minPrice?: number;
    maxPrice?: number;
    mineOnlyUserId?: string;
  }) {
    const conditions = [];

    if (filters?.q?.trim()) {
      const pattern = `%${filters.q.trim()}%`;
      conditions.push(
        or(ilike(listings.title, pattern), ilike(listings.description, pattern)),
      );
    }
    if (filters?.category?.trim()) {
      conditions.push(ilike(listings.category, `%${filters.category.trim()}%`));
    }
    if (filters?.location?.trim()) {
      conditions.push(ilike(listings.location, `%${filters.location.trim()}%`));
    }
    if (filters?.listingType?.trim()) {
      conditions.push(eq(listings.listingType, filters.listingType.trim()));
    }
    if (filters?.exportOnly) {
      conditions.push(eq(listings.exportAvailable, true));
    }
    if (typeof filters?.minPrice === 'number' && !Number.isNaN(filters.minPrice)) {
      conditions.push(gte(listings.priceMin, filters.minPrice));
    }
    if (typeof filters?.maxPrice === 'number' && !Number.isNaN(filters.maxPrice)) {
      conditions.push(lte(listings.priceMax, filters.maxPrice));
    }
    if (filters?.mineOnlyUserId) {
      conditions.push(eq(listings.ownerId, filters.mineOnlyUserId));
    }

    const rows =
      conditions.length > 0
        ? await this.db
            .select()
            .from(listings)
            .where(and(...conditions))
            .orderBy(desc(listings.createdAt))
        : await this.db
            .select()
            .from(listings)
            .orderBy(desc(listings.createdAt));

    return this.hydrateListings(rows);
  }

  async getListingById(listingId: string) {
    const [row] = await this.db
      .select()
      .from(listings)
      .where(eq(listings.id, listingId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Listing not found');
    }

    const [hydrated] = await this.hydrateListings([row]);
    return hydrated;
  }

  async deleteListing(userId: string, listingId: string) {
    const [row] = await this.db
      .select()
      .from(listings)
      .where(eq(listings.id, listingId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Listing not found');
    }

    if (row.ownerId !== userId) {
      throw new ForbiddenException('You can only delete your own listings');
    }

    await this.db.delete(listings).where(eq(listings.id, listingId));
    return { deleted: true, id: listingId };
  }
}
