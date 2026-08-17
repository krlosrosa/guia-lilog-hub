import { Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingCampaigns } from '~/core/database/schema/marketing-franchisee.schema';
import {
  MarketingCampaignRepository,
  type ListMarketingCampaignsQuery,
  type MarketingCampaignRecord,
} from '~/modules/marketing/domain/marketing-campaign-repository.port';

@Injectable()
export class DrizzleMarketingCampaignRepository extends MarketingCampaignRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async list(query: ListMarketingCampaignsQuery) {
    const conditions = and(
      eq(marketingCampaigns.franchiseeId, query.franchiseeId),
      isNull(marketingCampaigns.deletedAt),
    );

    const [countRow] = await this.drizzleService.db
      .select({ total: sql<number>`count(*)::int` })
      .from(marketingCampaigns)
      .where(conditions);

    const skip = calculateSkip(query.page, query.limit);
    const rows = await this.drizzleService.db
      .select()
      .from(marketingCampaigns)
      .where(conditions)
      .orderBy(desc(marketingCampaigns.createdAt))
      .limit(query.limit)
      .offset(skip);

    const data = rows.map((row) => this.toRecord(row));
    return buildPaginatedResult(
      data,
      countRow?.total ?? 0,
      query.page,
      query.limit,
    );
  }

  async findById(id: string): Promise<MarketingCampaignRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingCampaigns)
      .where(
        and(eq(marketingCampaigns.id, id), isNull(marketingCampaigns.deletedAt)),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async create(input: {
    franchiseeId: string;
    agentId: string;
    agentVersionId: string;
    title: string;
    concept: string | null;
    status: 'DRAFT' | 'GENERATED';
  }): Promise<MarketingCampaignRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingCampaigns)
      .values(input)
      .returning();

    return this.toRecord(row);
  }

  async softDelete(id: string, franchiseeId: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(marketingCampaigns)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(marketingCampaigns.id, id),
          eq(marketingCampaigns.franchiseeId, franchiseeId),
          isNull(marketingCampaigns.deletedAt),
        ),
      )
      .returning({ id: marketingCampaigns.id });

    return rows.length > 0;
  }

  private toRecord(
    row: typeof marketingCampaigns.$inferSelect,
  ): MarketingCampaignRecord {
    return {
      id: row.id,
      franchiseeId: row.franchiseeId,
      agentId: row.agentId,
      agentVersionId: row.agentVersionId,
      title: row.title,
      concept: row.concept,
      status: row.status,
      createdAt: row.createdAt,
    };
  }
}
