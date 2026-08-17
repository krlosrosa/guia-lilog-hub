import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { collectionQuota } from '~/core/database/schema/cinema.schema';
import { CollectionQuotaRepository } from '~/modules/cinema-agenda/domain/collection-quota-repository.port';

@Injectable()
export class DrizzleCollectionQuotaRepository extends CollectionQuotaRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async getCurrentCount(cityId: string, periodYm: string): Promise<number> {
    const rows = await this.drizzleService.db
      .select({ collectionsCount: collectionQuota.collectionsCount })
      .from(collectionQuota)
      .where(
        sql`${collectionQuota.cityId} = ${cityId} AND ${collectionQuota.periodYm} = ${periodYm}`,
      )
      .limit(1);

    return rows[0]?.collectionsCount ?? 0;
  }

  async increment(
    cityId: string,
    periodYm: string,
    amount = 1,
  ): Promise<number> {
    const existing = await this.drizzleService.db
      .select()
      .from(collectionQuota)
      .where(
        sql`${collectionQuota.cityId} = ${cityId} AND ${collectionQuota.periodYm} = ${periodYm}`,
      )
      .limit(1);

    if (existing[0]) {
      const [row] = await this.drizzleService.db
        .update(collectionQuota)
        .set({
          collectionsCount: existing[0].collectionsCount + amount,
          updatedAt: new Date(),
        })
        .where(eq(collectionQuota.id, existing[0].id))
        .returning({ collectionsCount: collectionQuota.collectionsCount });

      return row.collectionsCount;
    }

    const [row] = await this.drizzleService.db
      .insert(collectionQuota)
      .values({
        cityId,
        periodYm,
        collectionsCount: amount,
      })
      .returning({ collectionsCount: collectionQuota.collectionsCount });

    return row.collectionsCount;
  }
}
