import { Injectable } from '@nestjs/common';
import {
  and,
  eq,
  getTableColumns,
  gt,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { establishments } from '~/core/database/schema/establishments.schema';
import { categories } from '~/core/database/schema/taxonomy.schema';
import type { BusinessHours } from '~/modules/establishments/domain/business-hours.vo';
import { CompletenessService } from '~/modules/establishments/domain/completeness.service';
import type { EstablishmentCategoryValue } from '~/modules/establishments/domain/establishment-category.vo';
import type { EstablishmentClassificationSource } from '~/modules/establishments/domain/establishment-reason-codes';
import {
  EstablishmentRepository,
  type ApplyBillingEligibilityRow,
  type EstablishmentListItem,
  type ListEstablishmentsQuery,
  type ListEstablishmentsResult,
  type ListPublicEstablishmentsQuery,
  type ListPublicEstablishmentsResult,
  type PublicEstablishmentListItem,
} from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

const leafCategories = categories;
const rootCategories = alias(categories, 'root_categories');

type EstablishmentRow = typeof establishments.$inferSelect;

type EstablishmentRowWithCoords = Omit<EstablishmentRow, 'category'> & {
  category: string | null;
  leafCategoryId: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  categorySource: EstablishmentClassificationSource | null;
  lat: number | null;
  lng: number | null;
};

@Injectable()
export class DrizzleEstablishmentRepository extends EstablishmentRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<Establishment | null> {
    const rows = await this.drizzleService.db
      .select(this.buildEstablishmentSelect())
      .from(establishments)
      .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
      .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
      .where(and(eq(establishments.id, id), isNull(establishments.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async findByIdForOwner(
    id: string,
    ownerId: string,
    cityId: string,
  ): Promise<Establishment | null> {
    const rows = await this.drizzleService.db
      .select(this.buildEstablishmentSelect())
      .from(establishments)
      .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
      .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
      .where(
        and(
          eq(establishments.id, id),
          eq(establishments.ownerId, ownerId),
          eq(establishments.cityId, cityId),
          isNull(establishments.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async findByIds(ids: string[]): Promise<Map<string, Establishment>> {
    if (ids.length === 0) {
      return new Map();
    }

    const uniqueIds = [...new Set(ids)];
    const rows = await this.drizzleService.db
      .select(this.buildEstablishmentSelect())
      .from(establishments)
      .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
      .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
      .where(
        and(
          inArray(establishments.id, uniqueIds),
          isNull(establishments.deletedAt),
        ),
      );

    const result = new Map<string, Establishment>();

    for (const row of rows) {
      const entity = this.toEntity(row);
      result.set(entity.id, entity);
    }

    return result;
  }

  async applyBillingEligibility(
    rows: ApplyBillingEligibilityRow[],
  ): Promise<number> {
    if (rows.length === 0) {
      return 0;
    }

    const now = new Date();
    const valueRows = rows.map(
      (row) =>
        sql`(${row.establishmentId}::uuid, ${row.status}, ${row.eligible}, ${row.eligibleUntil}, ${row.source})`,
    );

    const result = await this.drizzleService.db.execute(sql`
      UPDATE ${establishments} AS e
      SET
        billing_status = v.billing_status,
        billing_eligible = v.billing_eligible,
        billing_eligible_until = v.billing_eligible_until,
        billing_status_source = v.billing_status_source,
        billing_status_updated_at = ${now},
        updated_at = ${now}
      FROM (
        VALUES ${sql.join(valueRows, sql`, `)}
      ) AS v(id, billing_status, billing_eligible, billing_eligible_until, billing_status_source)
      WHERE e.id = v.id
        AND e.deleted_at IS NULL
    `);

    return result.rowCount ?? rows.length;
  }

  async updateClassification(
    establishmentId: string,
    leafCategoryId: string | null,
    categorySource: EstablishmentClassificationSource | null,
  ): Promise<void> {
    await this.drizzleService.db
      .update(establishments)
      .set({
        categoryId: leafCategoryId,
        categorySource,
        updatedAt: new Date(),
      })
      .where(eq(establishments.id, establishmentId));
  }

  /** @deprecated Use updateClassification */
  async updateCategoryId(
    establishmentId: string,
    categoryId: string | null,
  ): Promise<void> {
    await this.updateClassification(establishmentId, categoryId, null);
  }

  async save(establishment: Establishment): Promise<void> {
    const existing = await this.findById(establishment.id);
    const dto = establishment.toDto();

    const rowValues = {
      ownerId: dto.ownerId,
      cityId: dto.cityId,
      name: dto.name,
      slug: dto.slug,
      description: dto.description,
      cep: dto.cep,
      street: dto.street,
      number: dto.number,
      complement: dto.complement,
      neighborhood: dto.neighborhood,
      addressCity: dto.addressCity,
      addressState: dto.addressState,
      coverPhotoKey: dto.coverPhotoKey,
      logoKey: dto.logoKey,
      businessHours: dto.businessHours,
      phone: dto.phone,
      whatsapp: dto.whatsapp,
      email: dto.email,
      instagramOrSite: dto.instagramOrSite,
      isComplete: dto.isComplete,
      isActive: dto.isActive,
      billingStatus: establishment.billingStatus,
      billingEligible: establishment.billingEligible,
      billingEligibleUntil: establishment.billingEligibleUntil,
      billingStatusSource: establishment.billingStatusSource,
      billingStatusUpdatedAt: establishment.billingStatusUpdatedAt,
      updatedAt: establishment.updatedAt,
    };

    let locationValue: SQL | null | undefined;
    if (dto.lat != null && dto.lng != null) {
      locationValue = sql`ST_SetSRID(ST_MakePoint(${dto.lng}, ${dto.lat}), 4326)::geography`;
    } else if (establishment.locationCleared) {
      locationValue = null;
    } else {
      locationValue = undefined;
    }

    const persistValues = {
      ...rowValues,
      ...(locationValue !== undefined ? { location: locationValue } : {}),
    };

    if (existing) {
      await this.drizzleService.db
        .update(establishments)
        .set(persistValues)
        .where(eq(establishments.id, establishment.id));

      return;
    }

    await this.drizzleService.db.insert(establishments).values({
      id: establishment.id,
      ...persistValues,
      createdAt: establishment.createdAt,
    });
  }

  async existsSlugInCity(
    slug: string,
    cityId: string,
    excludeEstablishmentId?: string,
  ): Promise<boolean> {
    const conditions: SQL[] = [
      eq(establishments.cityId, cityId),
      isNull(establishments.deletedAt),
      sql`lower(${establishments.slug}) = lower(${slug})`,
    ];

    if (excludeEstablishmentId) {
      conditions.push(ne(establishments.id, excludeEstablishmentId));
    }

    const rows = await this.drizzleService.db
      .select({ id: establishments.id })
      .from(establishments)
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  async listSlugsByCity(cityId: string): Promise<string[]> {
    const rows = await this.drizzleService.db
      .select({ slug: establishments.slug })
      .from(establishments)
      .where(
        and(eq(establishments.cityId, cityId), isNull(establishments.deletedAt)),
      );

    return rows.map((row) => row.slug);
  }

  async list(query: ListEstablishmentsQuery): Promise<ListEstablishmentsResult> {
    const whereClause = and(
      eq(establishments.ownerId, query.ownerId),
      eq(establishments.cityId, query.cityId),
      isNull(establishments.deletedAt),
    );
    const skip = calculateSkip(query.page, query.limit);

    const [rows, countRows] = await Promise.all([
      this.drizzleService.db
        .select({
          id: establishments.id,
          name: establishments.name,
          category: sql<string | null>`coalesce(${leafCategories.legacyEnum}, ${establishments.category}::text)`,
          leafCategoryId: establishments.categoryId,
          categoryName: sql<string | null>`coalesce(${rootCategories.name}, ${leafCategories.name})`,
          cep: establishments.cep,
          street: establishments.street,
          number: establishments.number,
          neighborhood: establishments.neighborhood,
          phone: establishments.phone,
          isComplete: establishments.isComplete,
          isActive: establishments.isActive,
        })
        .from(establishments)
        .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
        .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
        .where(whereClause)
        .orderBy(establishments.name)
        .limit(query.limit)
        .offset(skip),
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(establishments)
        .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
        .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;

    return {
      items: rows.map((row) => this.toListItem(row)),
      total,
    };
  }

  async listPublicByCity(
    query: ListPublicEstablishmentsQuery,
  ): Promise<ListPublicEstablishmentsResult> {
    const filters: SQL[] = [
      eq(establishments.cityId, query.cityId),
      eq(establishments.isActive, true),
      eq(establishments.isComplete, true),
      isNull(establishments.deletedAt),
    ];

    if (query.applyBillingVitrineGate) {
      filters.push(
        eq(establishments.billingEligible, true),
        or(
          isNull(establishments.billingEligibleUntil),
          gt(establishments.billingEligibleUntil, sql`now()`),
        )!,
      );
    }

    const whereClause = and(...filters);
    const skip = calculateSkip(query.page, query.limit);

    const [rows, countRows] = await Promise.all([
      this.drizzleService.db
        .select({
          id: establishments.id,
          name: establishments.name,
          slug: establishments.slug,
          category: sql<string | null>`coalesce(${leafCategories.legacyEnum}, ${establishments.category}::text)`,
          categoryName: sql<string | null>`coalesce(${rootCategories.name}, ${leafCategories.name})`,
          street: establishments.street,
          number: establishments.number,
          neighborhood: establishments.neighborhood,
          coverPhotoKey: establishments.coverPhotoKey,
        })
        .from(establishments)
        .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
        .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
        .where(whereClause)
        .orderBy(establishments.name)
        .limit(query.limit)
        .offset(skip),
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(establishments)
        .leftJoin(leafCategories, eq(establishments.categoryId, leafCategories.id))
        .leftJoin(rootCategories, eq(leafCategories.parentId, rootCategories.id))
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;

    return {
      items: rows.map((row) => this.toPublicListItem(row)),
      total,
    };
  }

  private buildEstablishmentSelect() {
    return {
      ...getTableColumns(establishments),
      category: sql<string | null>`coalesce(${leafCategories.legacyEnum}, ${establishments.category}::text)`,
      leafCategoryId: establishments.categoryId,
      categoryId: sql<string | null>`coalesce(${rootCategories.id}, ${leafCategories.id})`,
      subcategoryId: sql<string | null>`case when ${leafCategories.parentId} is not null then ${leafCategories.id} else null end`,
      categoryName: sql<string | null>`coalesce(${rootCategories.name}, ${leafCategories.name})`,
      subcategoryName: sql<string | null>`case when ${leafCategories.parentId} is not null then ${leafCategories.name} else null end`,
      categorySource: establishments.categorySource,
      lat: sql<number | null>`ST_Y(${establishments.location}::geometry)`,
      lng: sql<number | null>`ST_X(${establishments.location}::geometry)`,
    };
  }

  private toEntity(row: EstablishmentRowWithCoords): Establishment {
    return new Establishment({
      id: row.id,
      ownerId: row.ownerId,
      cityId: row.cityId,
      name: row.name,
      slug: row.slug,
      description: row.description,
      category: row.category as EstablishmentCategoryValue | null,
      leafCategoryId: row.leafCategoryId,
      categoryId: row.categoryId,
      subcategoryId: row.subcategoryId,
      categoryName: row.categoryName,
      subcategoryName: row.subcategoryName,
      categorySource: row.categorySource,
      cep: row.cep,
      street: row.street,
      number: row.number,
      complement: row.complement,
      neighborhood: row.neighborhood,
      lat: row.lat,
      lng: row.lng,
      addressCity: row.addressCity,
      addressState: row.addressState,
      coverPhotoKey: row.coverPhotoKey,
      logoKey: row.logoKey,
      businessHours: row.businessHours as BusinessHours | null,
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      instagramOrSite: row.instagramOrSite,
      isComplete: row.isComplete,
      isActive: row.isActive,
      billingStatus: row.billingStatus,
      billingEligible: row.billingEligible,
      billingEligibleUntil: row.billingEligibleUntil,
      billingStatusSource: row.billingStatusSource,
      billingStatusUpdatedAt: row.billingStatusUpdatedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }

  private toListItem(row: {
    id: string;
    name: string;
    category: string | null;
    leafCategoryId: string | null;
    categoryName: string | null;
    cep: string | null;
    street: string | null;
    number: string | null;
    neighborhood: string | null;
    phone: string | null;
    isComplete: boolean;
    isActive: boolean;
  }): EstablishmentListItem {
    const completenessInput = {
      name: row.name,
      categoryId: row.leafCategoryId,
      cep: row.cep,
      street: row.street,
      number: row.number,
      neighborhood: row.neighborhood,
      phone: row.phone,
    };

    const addressSummary =
      row.street && row.number && row.neighborhood
        ? `${row.street}, ${row.number} — ${row.neighborhood}`
        : null;

    return {
      id: row.id,
      name: row.name,
      category: row.category as EstablishmentCategoryValue | null,
      addressSummary,
      isComplete: row.isComplete,
      isActive: row.isActive,
      resumeGroupHint: CompletenessService.resumeGroupHint(completenessInput),
    };
  }

  private toPublicListItem(row: {
    id: string;
    name: string;
    slug: string;
    category: string | null;
    street: string | null;
    number: string | null;
    neighborhood: string | null;
    coverPhotoKey: string | null;
  }): PublicEstablishmentListItem {
    const addressSummary =
      row.street && row.number && row.neighborhood
        ? `${row.street}, ${row.number} — ${row.neighborhood}`
        : null;

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      category: row.category as EstablishmentCategoryValue | null,
      addressSummary,
      coverPhotoKey: row.coverPhotoKey,
    };
  }
}
