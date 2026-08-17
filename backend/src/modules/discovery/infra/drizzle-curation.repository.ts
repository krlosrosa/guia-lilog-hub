import { Injectable } from '@nestjs/common';
import {
  and,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { cities } from '~/core/database/schema/cities.schema';
import {
  establishmentAttributes,
  establishmentEmbeddings,
  establishmentSemanticProfiles,
} from '~/core/database/schema/establishment-semantic.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { attributes, categories } from '~/core/database/schema/taxonomy.schema';
import {
  CurationRepository,
  type CurationDetail,
  type CurationListRow,
  type HumanCorrectionInput,
  type ListCurationQuery,
  type Paginated,
} from '~/modules/discovery/domain/curation-repository.port';

const PLACEHOLDER_HASH = '0'.repeat(64);
const EMBEDDING_DIMENSIONS = 1536;
const suggestedCategory = alias(categories, 'suggested_category');

@Injectable()
export class DrizzleCurationRepository extends CurationRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listForCuration(
    query: ListCurationQuery,
  ): Promise<Paginated<CurationListRow>> {
    const conditions = this.buildListConditions(query);
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const skip = calculateSkip(query.page, query.limit);

    const baseFrom = this.drizzleService.db
      .select({
        establishmentId: establishments.id,
        name: establishments.name,
        slug: establishments.slug,
        cityId: establishments.cityId,
        cityName: cities.name,
        categoryId: establishments.categoryId,
        confidence: establishmentSemanticProfiles.confidence,
        profileSource: establishmentSemanticProfiles.source,
        indexStatus: establishmentEmbeddings.status,
      })
      .from(establishments)
      .innerJoin(cities, eq(establishments.cityId, cities.id))
      .leftJoin(
        establishmentSemanticProfiles,
        eq(
          establishmentSemanticProfiles.establishmentId,
          establishments.id,
        ),
      )
      .leftJoin(
        establishmentEmbeddings,
        eq(establishmentEmbeddings.establishmentId, establishments.id),
      );

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(establishments)
        .innerJoin(cities, eq(establishments.cityId, cities.id))
        .leftJoin(
          establishmentSemanticProfiles,
          eq(
            establishmentSemanticProfiles.establishmentId,
            establishments.id,
          ),
        )
        .leftJoin(
          establishmentEmbeddings,
          eq(establishmentEmbeddings.establishmentId, establishments.id),
        )
        .where(whereClause),
      (whereClause ? baseFrom.where(whereClause) : baseFrom)
        .orderBy(establishments.name)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.count ?? 0;
    const data: CurationListRow[] = rows.map((row) => ({
      establishmentId: row.establishmentId,
      name: row.name,
      slug: row.slug,
      cityId: row.cityId,
      cityName: row.cityName,
      categoryId: row.categoryId,
      confidence: row.confidence ?? null,
      profileSource: row.profileSource ?? null,
      indexStatus: row.indexStatus ?? null,
    }));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async findCurationDetail(
    establishmentId: string,
  ): Promise<CurationDetail | null> {
    const establishmentRows = await this.drizzleService.db
      .select({
        establishmentId: establishments.id,
        name: establishments.name,
        slug: establishments.slug,
        cityId: establishments.cityId,
        cityName: cities.name,
        categoryId: establishments.categoryId,
        categoryName: categories.name,
        categorySource: establishments.categorySource,
        profileServices: establishmentSemanticProfiles.services,
        profileSpecialties: establishmentSemanticProfiles.specialties,
        profileKeywords: establishmentSemanticProfiles.keywords,
        suggestedCategoryId: establishmentSemanticProfiles.suggestedCategoryId,
        suggestedCategoryName: suggestedCategory.name,
        confidence: establishmentSemanticProfiles.confidence,
        profileSource: establishmentSemanticProfiles.source,
        model: establishmentSemanticProfiles.model,
        generatedAt: establishmentSemanticProfiles.generatedAt,
        indexStatus: establishmentEmbeddings.status,
      })
      .from(establishments)
      .innerJoin(cities, eq(establishments.cityId, cities.id))
      .leftJoin(categories, eq(establishments.categoryId, categories.id))
      .leftJoin(
        establishmentSemanticProfiles,
        eq(
          establishmentSemanticProfiles.establishmentId,
          establishments.id,
        ),
      )
      .leftJoin(
        suggestedCategory,
        eq(
          suggestedCategory.id,
          establishmentSemanticProfiles.suggestedCategoryId,
        ),
      )
      .leftJoin(
        establishmentEmbeddings,
        eq(establishmentEmbeddings.establishmentId, establishments.id),
      )
      .where(
        and(
          eq(establishments.id, establishmentId),
          isNull(establishments.deletedAt),
        ),
      )
      .limit(1);

    const establishment = establishmentRows[0];
    if (!establishment) {
      return null;
    }

    const attributeRows = await this.drizzleService.db
      .select({
        attributeId: establishmentAttributes.attributeId,
        attributeName: attributes.name,
        attributeSlug: attributes.slug,
        source: establishmentAttributes.source,
      })
      .from(establishmentAttributes)
      .innerJoin(attributes, eq(establishmentAttributes.attributeId, attributes.id))
      .where(eq(establishmentAttributes.establishmentId, establishmentId));

    const profile =
      establishment.confidence && establishment.profileSource
        ? {
            services: (establishment.profileServices as string[]) ?? [],
            specialties: (establishment.profileSpecialties as string[]) ?? [],
            keywords: (establishment.profileKeywords as string[]) ?? [],
            suggestedCategoryId: establishment.suggestedCategoryId,
            suggestedCategoryName: establishment.suggestedCategoryName,
            confidence: establishment.confidence,
            source: establishment.profileSource,
            model: establishment.model,
            generatedAt: establishment.generatedAt!,
          }
        : null;

    return {
      establishmentId: establishment.establishmentId,
      name: establishment.name,
      slug: establishment.slug,
      cityId: establishment.cityId,
      cityName: establishment.cityName,
      categoryId: establishment.categoryId,
      categoryName: establishment.categoryName,
      categorySource: establishment.categorySource,
      profile,
      attributes: attributeRows.map((row) => ({
        attributeId: row.attributeId,
        attributeName: row.attributeName,
        attributeSlug: row.attributeSlug,
        source: row.source,
      })),
      indexStatus: establishment.indexStatus ?? null,
    };
  }

  async saveHumanCorrection(input: HumanCorrectionInput): Promise<void> {
    const uniqueAttributeIds = [...new Set(input.attributeIds)];

    await this.drizzleService.db.transaction(async (tx) => {
      const existingEstablishment = await tx
        .select({
          categorySource: establishments.categorySource,
        })
        .from(establishments)
        .where(eq(establishments.id, input.establishmentId))
        .limit(1);

      const existingProfile = await tx
        .select({
          sourceHash: establishmentSemanticProfiles.sourceHash,
          model: establishmentSemanticProfiles.model,
        })
        .from(establishmentSemanticProfiles)
        .where(
          eq(
            establishmentSemanticProfiles.establishmentId,
            input.establishmentId,
          ),
        )
        .limit(1);

      const profileRow = existingProfile[0];
      const sourceHash = profileRow?.sourceHash ?? PLACEHOLDER_HASH;

      await tx
        .insert(establishmentSemanticProfiles)
        .values({
          establishmentId: input.establishmentId,
          sourceHash,
          services: input.services,
          specialties: input.specialties,
          keywords: [],
          suggestedCategoryId: null,
          confidence: 'HIGH',
          source: 'OWNER',
          model: profileRow?.model ?? null,
          generatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: establishmentSemanticProfiles.establishmentId,
          set: {
            services: input.services,
            specialties: input.specialties,
            confidence: 'HIGH',
            source: 'OWNER',
            generatedAt: new Date(),
          },
        });

      const ownerCategoryLocked =
        existingEstablishment[0]?.categorySource === 'OWNER';

      if (!ownerCategoryLocked) {
        await tx
          .update(establishments)
          .set({
            categoryId: input.categoryId,
            categorySource: input.categoryId ? 'CURATION' : null,
          })
          .where(eq(establishments.id, input.establishmentId));
      }

      await tx
        .delete(establishmentAttributes)
        .where(
          and(
            eq(establishmentAttributes.establishmentId, input.establishmentId),
            eq(establishmentAttributes.source, 'AI'),
          ),
        );

      if (uniqueAttributeIds.length > 0) {
        await tx
          .insert(establishmentAttributes)
          .values(
            uniqueAttributeIds.map((attributeId) => ({
              establishmentId: input.establishmentId,
              attributeId,
              source: 'OWNER' as const,
            })),
          )
          .onConflictDoUpdate({
            target: [
              establishmentAttributes.establishmentId,
              establishmentAttributes.attributeId,
            ],
            set: { source: 'OWNER' },
          });
      }
    });
  }

  async markStaleByCategoryIds(
    categoryIds: string[],
    cityId?: string,
  ): Promise<number> {
    if (categoryIds.length === 0) {
      return 0;
    }

    const cityFilter = cityId ? sql`and e.city_id = ${cityId}` : sql``;

    return this.markStaleFromEstablishmentSelect(
      sql`
        select e.id
        from ${establishments} e
        where e.deleted_at is null
          and e.category_id in (${sql.join(
            categoryIds.map((id) => sql`${id}`),
            sql`, `,
          )})
          ${cityFilter}
      `,
    );
  }

  async markStaleByAttributeId(
    attributeId: string,
    cityId?: string,
  ): Promise<number> {
    const cityFilter = cityId ? sql`and e.city_id = ${cityId}` : sql``;

    return this.markStaleFromEstablishmentSelect(
      sql`
        select distinct e.id
        from ${establishments} e
        inner join ${establishmentAttributes} ea
          on ea.establishment_id = e.id
        where e.deleted_at is null
          and ea.attribute_id = ${attributeId}
          ${cityFilter}
      `,
    );
  }

  async markStaleByEstablishmentIds(ids: string[]): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }

    return this.markStaleFromEstablishmentSelect(
      sql`
        select e.id
        from ${establishments} e
        where e.deleted_at is null
          and e.id in (${sql.join(
            ids.map((id) => sql`${id}`),
            sql`, `,
          )})
      `,
    );
  }

  private buildListConditions(query: ListCurationQuery): SQL[] {
    const conditions: SQL[] = [isNull(establishments.deletedAt)];

    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(
          ilike(establishments.name, pattern),
          ilike(establishments.slug, pattern),
        )!,
      );
    }

    if (query.cityId) {
      conditions.push(eq(establishments.cityId, query.cityId));
    }

    if (query.priority === 'low-confidence') {
      conditions.push(eq(establishmentSemanticProfiles.confidence, 'LOW'));
    } else if (query.priority === 'unclassified') {
      conditions.push(isNull(establishments.categoryId));
    } else if (query.priority === 'stale') {
      conditions.push(
        or(
          isNull(establishmentEmbeddings.status),
          inArray(establishmentEmbeddings.status, [
            'STALE',
            'PENDING',
            'FAILED',
          ]),
        )!,
      );
    } else if (query.priority === 'curated') {
      conditions.push(eq(establishmentSemanticProfiles.source, 'OWNER'));
    }

    return conditions;
  }

  private async markStaleFromEstablishmentSelect(
    selectSql: SQL,
  ): Promise<number> {
    const zeroVector = sql.raw(
      `'[${new Array(EMBEDDING_DIMENSIONS).fill(0).join(',')}]'::vector(${EMBEDDING_DIMENSIONS})`,
    );

    const result = await this.drizzleService.db.execute(sql`
      insert into ${establishmentEmbeddings} (
        establishment_id,
        content_hash,
        embedding,
        model,
        dimensions,
        status,
        updated_at
      )
      select
        selected.id,
        ${PLACEHOLDER_HASH},
        ${zeroVector},
        'unknown',
        ${EMBEDDING_DIMENSIONS},
        'STALE',
        now()
      from (${selectSql}) as selected(id)
      on conflict (establishment_id) do update
      set status = 'STALE', updated_at = now()
    `);

    return Number(result.rowCount ?? 0);
  }
}
