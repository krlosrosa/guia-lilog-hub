import { Injectable } from '@nestjs/common';
import { asc, eq, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingPostVersions } from '~/core/database/schema/marketing-posts.schema';
import {
  MarketingPostVersionRepository,
  type MarketingPostVersionRecord,
} from '~/modules/marketing/domain/marketing-post-version-repository.port';

@Injectable()
export class DrizzleMarketingPostVersionRepository extends MarketingPostVersionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listByPostId(postId: string): Promise<MarketingPostVersionRecord[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingPostVersions)
      .where(eq(marketingPostVersions.postId, postId))
      .orderBy(asc(marketingPostVersions.version));

    return rows.map((row) => this.toRecord(row));
  }

  async getLatestVersionNumber(postId: string): Promise<number> {
    const rows = await this.drizzleService.db
      .select({
        maxVersion: sql<number>`coalesce(max(${marketingPostVersions.version}), 0)`,
      })
      .from(marketingPostVersions)
      .where(eq(marketingPostVersions.postId, postId));

    return rows[0]?.maxVersion ?? 0;
  }

  async create(input: {
    postId: string;
    version: number;
    payload: Record<string, unknown>;
  }): Promise<MarketingPostVersionRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingPostVersions)
      .values(input)
      .returning();

    return this.toRecord(row);
  }

  private toRecord(
    row: typeof marketingPostVersions.$inferSelect,
  ): MarketingPostVersionRecord {
    return {
      id: row.id,
      postId: row.postId,
      version: row.version,
      payload: row.payload as Record<string, unknown>,
      createdAt: row.createdAt,
    };
  }
}
