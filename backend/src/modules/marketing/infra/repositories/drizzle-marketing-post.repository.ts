import { Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingPosts } from '~/core/database/schema/marketing-posts.schema';
import {
  MarketingPostRepository,
  type MarketingPostRecord,
} from '~/modules/marketing/domain/marketing-post-repository.port';
import type {
  MarketingImageStatus,
  MarketingPostType,
} from '~/modules/marketing/domain/marketing.types';

@Injectable()
export class DrizzleMarketingPostRepository extends MarketingPostRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<MarketingPostRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingPosts)
      .where(and(eq(marketingPosts.id, id), isNull(marketingPosts.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async listByCampaignId(campaignId: string): Promise<MarketingPostRecord[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingPosts)
      .where(
        and(
          eq(marketingPosts.campaignId, campaignId),
          isNull(marketingPosts.deletedAt),
        ),
      )
      .orderBy(asc(marketingPosts.createdAt));

    return rows.map((row) => this.toRecord(row));
  }

  async create(input: {
    campaignId: string;
    franchiseeId: string;
    type: MarketingPostType;
    payload: Record<string, unknown>;
    imageStatus?: MarketingImageStatus;
  }): Promise<MarketingPostRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingPosts)
      .values({
        campaignId: input.campaignId,
        franchiseeId: input.franchiseeId,
        type: input.type,
        payload: input.payload,
        imageStatus: input.imageStatus ?? 'PENDING',
      })
      .returning();

    return this.toRecord(row);
  }

  async updatePayload(
    id: string,
    payload: Record<string, unknown>,
  ): Promise<MarketingPostRecord> {
    const [row] = await this.drizzleService.db
      .update(marketingPosts)
      .set({ payload, updatedAt: new Date() })
      .where(eq(marketingPosts.id, id))
      .returning();

    return this.toRecord(row);
  }

  async updateImageStatus(
    id: string,
    imageStatus: MarketingImageStatus,
  ): Promise<void> {
    await this.drizzleService.db
      .update(marketingPosts)
      .set({ imageStatus, updatedAt: new Date() })
      .where(eq(marketingPosts.id, id));
  }

  async softDelete(id: string, franchiseeId: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(marketingPosts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(marketingPosts.id, id),
          eq(marketingPosts.franchiseeId, franchiseeId),
          isNull(marketingPosts.deletedAt),
        ),
      )
      .returning({ id: marketingPosts.id });

    return rows.length > 0;
  }

  private toRecord(
    row: typeof marketingPosts.$inferSelect,
  ): MarketingPostRecord {
    return {
      id: row.id,
      campaignId: row.campaignId,
      franchiseeId: row.franchiseeId,
      type: row.type as MarketingPostType,
      payload: row.payload as Record<string, unknown>,
      imageStatus: row.imageStatus as MarketingImageStatus,
      createdAt: row.createdAt,
    };
  }
}
