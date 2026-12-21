import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { AuthService } from '../auth/auth.service';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import { companyProfiles, listings, personalProfiles } from '../database/schema';
import { UpsertCompanyDto } from './businesses.dto';

@Injectable()
export class BusinessesService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly authService: AuthService,
  ) {}

  async upsertMyCompany(userId: string, dto: UpsertCompanyDto) {
    const [existing] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.ownerId, userId))
      .limit(1);

    if (!existing) {
      await this.db.insert(companyProfiles).values({
        ownerId: userId,
        companyName: dto.companyName.trim(),
        logoUrl: dto.logoUrl?.trim() ?? null,
        description: dto.description?.trim() ?? null,
        industry: dto.industry.trim(),
        category: dto.category?.trim() ?? null,
        location: dto.location.trim(),
        website: dto.website?.trim() ?? null,
        gstin: dto.gstin?.trim() ?? null,
        companySize: dto.companySize?.trim() ?? null,
        experienceYears: dto.experienceYears ?? 0,
        manufacturingCapabilities: dto.manufacturingCapabilities?.trim() ?? null,
        exportImportCapabilities: dto.exportImportCapabilities?.trim() ?? null,
        verificationStatus: 'unverified',
      });
    } else {
      await this.db
        .update(companyProfiles)
        .set({
          companyName: dto.companyName.trim(),
          logoUrl: dto.logoUrl !== undefined ? dto.logoUrl.trim() : existing.logoUrl,
          description:
            dto.description !== undefined ? dto.description.trim() : existing.description,
          industry: dto.industry.trim(),
          category: dto.category !== undefined ? dto.category.trim() : existing.category,
          location: dto.location.trim(),
          website: dto.website !== undefined ? dto.website.trim() : existing.website,
          gstin: dto.gstin !== undefined ? dto.gstin.trim() : existing.gstin,
          companySize:
            dto.companySize !== undefined ? dto.companySize.trim() : existing.companySize,
          experienceYears:
            dto.experienceYears !== undefined ? dto.experienceYears : existing.experienceYears,
          manufacturingCapabilities:
            dto.manufacturingCapabilities !== undefined
              ? dto.manufacturingCapabilities.trim()
              : existing.manufacturingCapabilities,
          exportImportCapabilities:
            dto.exportImportCapabilities !== undefined
              ? dto.exportImportCapabilities.trim()
              : existing.exportImportCapabilities,
          updatedAt: new Date(),
        })
        .where(eq(companyProfiles.id, existing.id));
    }

    return this.authService.buildUserBundle(userId);
  }

  async requestVerification(userId: string) {
    const [existing] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.ownerId, userId))
      .limit(1);

    if (!existing) {
      throw new BadRequestException('Create a company profile before requesting verification');
    }

    if (existing.verificationStatus === 'verified') {
      return { company: existing, message: 'Company is already verified' };
    }

    const [updated] = await this.db
      .update(companyProfiles)
      .set({
        verificationStatus: 'pending',
        updatedAt: new Date(),
      })
      .where(eq(companyProfiles.id, existing.id))
      .returning();

    return {
      company: updated,
      message: 'Verification request submitted for review',
    };
  }

  async listCompanies(query?: { q?: string; industry?: string; location?: string }) {
    const conditions = [];
    if (query?.q?.trim()) {
      const pattern = `%${query.q.trim()}%`;
      conditions.push(
        or(
          ilike(companyProfiles.companyName, pattern),
          ilike(companyProfiles.description, pattern),
          ilike(companyProfiles.category, pattern),
        ),
      );
    }
    if (query?.industry?.trim()) {
      conditions.push(ilike(companyProfiles.industry, `%${query.industry.trim()}%`));
    }
    if (query?.location?.trim()) {
      conditions.push(ilike(companyProfiles.location, `%${query.location.trim()}%`));
    }

    const rows =
      conditions.length > 0
        ? await this.db
            .select()
            .from(companyProfiles)
            .where(and(...conditions))
            .orderBy(desc(companyProfiles.createdAt))
        : await this.db
            .select()
            .from(companyProfiles)
            .orderBy(desc(companyProfiles.createdAt));

    return rows;
  }

  async getCompanyById(companyId: string) {
    const [company] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.id, companyId))
      .limit(1);

    if (!company) {
      throw new NotFoundException('Company profile not found');
    }

    const [ownerProfile] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, company.ownerId))
      .limit(1);

    const companyListings = await this.db
      .select()
      .from(listings)
      .where(eq(listings.companyId, company.id))
      .orderBy(desc(listings.createdAt));

    return {
      company,
      ownerProfile: ownerProfile ?? null,
      listings: companyListings,
    };
  }
}
