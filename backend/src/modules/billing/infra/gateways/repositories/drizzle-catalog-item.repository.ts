import { Injectable } from '@nestjs/common';
import { and, eq, isNull, type SQL } from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import {
  CatalogItemRepository,
  type ListCatalogItemsQuery,
} from '~/modules/billing/domain/catalog-item-repository.port';
import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';
import {
  catalogItemToEntity,
  catalogItemToRow,
} from '~/modules/billing/infra/gateways/repositories/catalog-item.mapper';

@Injectable()
export class DrizzleCatalogItemRepository extends CatalogItemRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<CatalogItem | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(catalogItems)
      .where(and(eq(catalogItems.id, id), isNull(catalogItems.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? catalogItemToEntity(row) : null;
  }

  async save(catalogItem: CatalogItem): Promise<void> {
    const existing = await this.findById(catalogItem.id);
    const rowValues = catalogItemToRow(catalogItem);

    if (existing) {
      await this.drizzleService.db
        .update(catalogItems)
        .set({
          name: rowValues.name,
          description: rowValues.description,
          price: rowValues.price,
          isActive: rowValues.isActive,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(catalogItems.id, catalogItem.id));
      return;
    }

    await this.drizzleService.db.insert(catalogItems).values(rowValues);
  }

  async list(
    query: ListCatalogItemsQuery,
  ): Promise<PaginatedResult<CatalogItem>> {
    const conditions: SQL[] = [isNull(catalogItems.deletedAt)];

    if (query.type) {
      conditions.push(eq(catalogItems.type, query.type));
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(catalogItems.isActive, query.isActive));
    }

    const whereClause = and(...conditions);

    const countRows = await this.drizzleService.db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(whereClause);

    const total = countRows.length;
    const skip = calculateSkip(query.page, query.limit);

    const rows = await this.drizzleService.db
      .select()
      .from(catalogItems)
      .where(whereClause)
      .orderBy(catalogItems.name)
      .limit(query.limit)
      .offset(skip);

    const data = rows.map((row) => catalogItemToEntity(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }
}
