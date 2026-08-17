import { Injectable } from '@nestjs/common';
import { desc, eq, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingGlobalInstructions } from '~/core/database/schema/marketing-config.schema';
import {
  MarketingGlobalInstructionRepository,
  type MarketingGlobalInstructionRecord,
} from '~/modules/marketing/domain/marketing-global-instruction-repository.port';

@Injectable()
export class DrizzleMarketingGlobalInstructionRepository extends MarketingGlobalInstructionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findActive(): Promise<MarketingGlobalInstructionRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingGlobalInstructions)
      .where(eq(marketingGlobalInstructions.isActive, true))
      .orderBy(desc(marketingGlobalInstructions.version))
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async getNextVersionNumber(): Promise<number> {
    const rows = await this.drizzleService.db
      .select({
        maxVersion: sql<number>`coalesce(max(${marketingGlobalInstructions.version}), 0)`,
      })
      .from(marketingGlobalInstructions);

    return (rows[0]?.maxVersion ?? 0) + 1;
  }

  async create(input: {
    version: number;
    content: string;
    isActive: boolean;
  }): Promise<MarketingGlobalInstructionRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingGlobalInstructions)
      .values(input)
      .returning();

    return this.toRecord(row);
  }

  async deactivateAll(): Promise<void> {
    await this.drizzleService.db
      .update(marketingGlobalInstructions)
      .set({ isActive: false });
  }

  private toRecord(
    row: typeof marketingGlobalInstructions.$inferSelect,
  ): MarketingGlobalInstructionRecord {
    return {
      id: row.id,
      version: row.version,
      content: row.content,
      isActive: row.isActive,
    };
  }
}
