import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingBrandProfiles } from '~/core/database/schema/marketing-franchisee.schema';
import {
  MarketingBrandProfileRepository,
  type MarketingBrandProfileRecord,
} from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';

@Injectable()
export class DrizzleMarketingBrandProfileRepository extends MarketingBrandProfileRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByFranchiseeId(
    franchiseeId: string,
  ): Promise<MarketingBrandProfileRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingBrandProfiles)
      .where(eq(marketingBrandProfiles.franchiseeId, franchiseeId))
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async upsert(input: {
    franchiseeId: string;
    palette: BrandPalette;
    brandName: string | null;
  }): Promise<MarketingBrandProfileRecord> {
    const existing = await this.findByFranchiseeId(input.franchiseeId);

    if (existing) {
      const [row] = await this.drizzleService.db
        .update(marketingBrandProfiles)
        .set({
          palette: input.palette,
          brandName: input.brandName,
          updatedAt: new Date(),
        })
        .where(eq(marketingBrandProfiles.id, existing.id))
        .returning();

      return this.toRecord(row);
    }

    const [row] = await this.drizzleService.db
      .insert(marketingBrandProfiles)
      .values({
        franchiseeId: input.franchiseeId,
        palette: input.palette,
        brandName: input.brandName,
      })
      .returning();

    return this.toRecord(row);
  }

  private toRecord(
    row: typeof marketingBrandProfiles.$inferSelect,
  ): MarketingBrandProfileRecord {
    return {
      id: row.id,
      franchiseeId: row.franchiseeId,
      palette: row.palette as BrandPalette,
      brandName: row.brandName,
    };
  }
}
