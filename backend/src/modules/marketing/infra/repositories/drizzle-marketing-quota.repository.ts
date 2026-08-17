import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingUsageQuota } from '~/core/database/schema/marketing-franchisee.schema';
import { MarketingQuotaRepository } from '~/modules/marketing/domain/marketing-quota-repository.port';

@Injectable()
export class DrizzleMarketingQuotaRepository extends MarketingQuotaRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async getCurrentCount(
    franchiseeId: string,
    periodYm: string,
  ): Promise<number> {
    const rows = await this.drizzleService.db
      .select({ aiCallsCount: marketingUsageQuota.aiCallsCount })
      .from(marketingUsageQuota)
      .where(
        sql`${marketingUsageQuota.franchiseeId} = ${franchiseeId} AND ${marketingUsageQuota.periodYm} = ${periodYm}`,
      )
      .limit(1);

    return rows[0]?.aiCallsCount ?? 0;
  }

  async increment(
    franchiseeId: string,
    periodYm: string,
    amount = 1,
  ): Promise<number> {
    const existing = await this.drizzleService.db
      .select()
      .from(marketingUsageQuota)
      .where(
        sql`${marketingUsageQuota.franchiseeId} = ${franchiseeId} AND ${marketingUsageQuota.periodYm} = ${periodYm}`,
      )
      .limit(1);

    if (existing[0]) {
      const [row] = await this.drizzleService.db
        .update(marketingUsageQuota)
        .set({
          aiCallsCount: existing[0].aiCallsCount + amount,
          updatedAt: new Date(),
        })
        .where(eq(marketingUsageQuota.id, existing[0].id))
        .returning({ aiCallsCount: marketingUsageQuota.aiCallsCount });

      return row.aiCallsCount;
    }

    const [row] = await this.drizzleService.db
      .insert(marketingUsageQuota)
      .values({
        franchiseeId,
        periodYm,
        aiCallsCount: amount,
      })
      .returning({ aiCallsCount: marketingUsageQuota.aiCallsCount });

    return row.aiCallsCount;
  }
}
