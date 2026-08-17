import { Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { cityPrices } from '~/core/database/schema/city-prices.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import {
  TrialMaintenanceQueryRepository,
  type TrialMaintenanceCandidate,
} from '~/modules/billing/domain/trial-maintenance-query.port';

@Injectable()
export class DrizzleTrialMaintenanceQueryRepository extends TrialMaintenanceQueryRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findCandidatesWithoutActiveBase(): Promise<TrialMaintenanceCandidate[]> {
    const rows = await this.drizzleService.db
      .select({
        establishmentId: establishments.id,
        ownerId: establishments.ownerId,
        cityId: establishments.cityId,
        createdAt: establishments.createdAt,
        isActive: establishments.isActive,
        isComplete: establishments.isComplete,
        cityHasPrice: sql<boolean>`${cityPrices.id} IS NOT NULL`,
      })
      .from(establishments)
      .leftJoin(
        subscriptions,
        and(
          eq(subscriptions.establishmentId, establishments.id),
          eq(subscriptions.kind, 'BASE'),
          sql`${subscriptions.status} <> 'CANCELED'`,
          isNull(subscriptions.deletedAt),
        ),
      )
      .leftJoin(
        cityPrices,
        and(
          eq(cityPrices.cityId, establishments.cityId),
          isNull(cityPrices.deletedAt),
        ),
      )
      .where(
        and(
          isNull(establishments.deletedAt),
          isNull(subscriptions.id),
        ),
      );

    return rows.map((row) => ({
      establishmentId: row.establishmentId,
      ownerId: row.ownerId,
      cityId: row.cityId,
      createdAt: row.createdAt,
      cityHasPrice: row.cityHasPrice,
      isActive: row.isActive,
      isComplete: row.isComplete,
    }));
  }
}
