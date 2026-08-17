import { Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingPostImages } from '~/core/database/schema/marketing-posts.schema';
import {
  MarketingPostImageRepository,
  type MarketingPostImageRecord,
} from '~/modules/marketing/domain/marketing-post-image-repository.port';

@Injectable()
export class DrizzleMarketingPostImageRepository extends MarketingPostImageRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listByPostId(postId: string): Promise<MarketingPostImageRecord[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingPostImages)
      .where(eq(marketingPostImages.postId, postId))
      .orderBy(asc(marketingPostImages.variationIndex));

    return rows.map((row) => ({
      id: row.id,
      postId: row.postId,
      storageKey: row.storageKey,
      aspectRatio: row.aspectRatio,
      variationIndex: row.variationIndex,
    }));
  }

  async create(input: {
    postId: string;
    storageKey: string;
    aspectRatio: string;
    variationIndex: number;
  }): Promise<MarketingPostImageRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingPostImages)
      .values(input)
      .returning();

    return {
      id: row.id,
      postId: row.postId,
      storageKey: row.storageKey,
      aspectRatio: row.aspectRatio,
      variationIndex: row.variationIndex,
    };
  }

  async deleteByPostId(postId: string): Promise<void> {
    await this.drizzleService.db
      .delete(marketingPostImages)
      .where(eq(marketingPostImages.postId, postId));
  }
}
