import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { FranchiseeClientQueryRepository } from '~/modules/billing/domain/franchisee-client-query.port';
import type {
  FranchiseeClientListItemDto,
  ListFranchiseeClientsQuery,
  PaginatedFranchiseeClientsResult,
} from '~/modules/billing/domain/franchisee-client.types';

@Injectable()
export class DrizzleFranchiseeClientQueryRepository extends FranchiseeClientQueryRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listByCities(
    query: ListFranchiseeClientsQuery,
  ): Promise<PaginatedFranchiseeClientsResult> {
    if (query.cityIds.length === 0) {
      return buildPaginatedResult([], 0, query.page, query.limit);
    }

    const conditions = this.buildFilterConditions(query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ total: sql<number>`count(*)::int` })
        .from(establishments)
        .innerJoin(
          establishmentOwners,
          eq(establishments.ownerId, establishmentOwners.id),
        )
        .where(whereClause),
      this.drizzleService.db
        .select({
          establishmentId: establishments.id,
          establishmentName: establishments.name,
          ownerName: establishmentOwners.name,
          ownerPhone: establishmentOwners.phone,
        })
        .from(establishments)
        .innerJoin(
          establishmentOwners,
          eq(establishments.ownerId, establishmentOwners.id),
        )
        .where(whereClause)
        .orderBy(establishments.name)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.total ?? 0;
    const establishmentIds = rows.map((row) => row.establishmentId);
    const modulesByEstablishment =
      await this.loadActiveModulesByEstablishmentIds(establishmentIds);

    const data: FranchiseeClientListItemDto[] = rows.map((row) => ({
      establishmentId: row.establishmentId,
      establishmentName: row.establishmentName,
      ownerName: row.ownerName,
      ownerPhone: row.ownerPhone,
      billingStatus: 'TRIAL',
      contractedModules: modulesByEstablishment.get(row.establishmentId) ?? [],
    }));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  private async loadActiveModulesByEstablishmentIds(
    establishmentIds: string[],
  ): Promise<
    Map<
      string,
      Array<{
        subscriptionId: string;
        catalogItemId: string;
        name: string;
      }>
    >
  > {
    const result = new Map<
      string,
      Array<{
        subscriptionId: string;
        catalogItemId: string;
        name: string;
      }>
    >();

    if (establishmentIds.length === 0) {
      return result;
    }

    const moduleRows = await this.drizzleService.db
      .select({
        establishmentId: subscriptions.establishmentId,
        subscriptionId: subscriptions.id,
        catalogItemId: subscriptions.catalogItemId,
        catalogItemName: catalogItems.name,
      })
      .from(subscriptions)
      .innerJoin(catalogItems, eq(subscriptions.catalogItemId, catalogItems.id))
      .where(
        and(
          inArray(subscriptions.establishmentId, establishmentIds),
          eq(subscriptions.kind, 'MODULE'),
          ne(subscriptions.status, 'CANCELED'),
          isNull(subscriptions.deletedAt),
        ),
      );

    for (const row of moduleRows) {
      if (!row.catalogItemId) {
        continue;
      }

      const modules = result.get(row.establishmentId) ?? [];
      modules.push({
        subscriptionId: row.subscriptionId,
        catalogItemId: row.catalogItemId,
        name: row.catalogItemName,
      });
      result.set(row.establishmentId, modules);
    }

    return result;
  }

  private buildFilterConditions(query: ListFranchiseeClientsQuery): SQL[] {
    const conditions: SQL[] = [
      inArray(establishments.cityId, query.cityIds),
      isNull(establishments.deletedAt),
      isNull(establishmentOwners.deletedAt),
    ];

    if (query.establishmentId) {
      conditions.push(eq(establishments.id, query.establishmentId));
    }

    return conditions;
  }
}
