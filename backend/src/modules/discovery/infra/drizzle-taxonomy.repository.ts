import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { cities } from '~/core/database/schema/cities.schema';
import { establishmentAttributes } from '~/core/database/schema/establishment-semantic.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import {
  attributes,
  categories,
  taxonomySynonyms,
} from '~/core/database/schema/taxonomy.schema';
import {
  TaxonomyRepository,
  type CategoryContext,
  type EstablishmentSemanticSource,
} from '~/modules/discovery/domain/taxonomy-repository.port';

@Injectable()
export class DrizzleTaxonomyRepository extends TaxonomyRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findCategoryIdByLegacyEnum(legacyEnum: string): Promise<string | null> {
    const rows = await this.drizzleService.db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.legacyEnum, legacyEnum),
          isNull(categories.parentId),
          isNull(categories.deletedAt),
        ),
      )
      .limit(1);

    return rows[0]?.id ?? null;
  }

  async findCategoryIdBySlug(slug: string): Promise<string | null> {
    const normalizedSlug = slug.trim().toLowerCase();
    if (!normalizedSlug) {
      return null;
    }

    const rows = await this.drizzleService.db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          sql`lower(${categories.slug}) = ${normalizedSlug}`,
          isNull(categories.deletedAt),
        ),
      )
      .limit(1);

    return rows[0]?.id ?? null;
  }

  async findEstablishmentSemanticSource(
    establishmentId: string,
  ): Promise<EstablishmentSemanticSource | null> {
    const rows = await this.drizzleService.db
      .select({
        establishmentId: establishments.id,
        cityId: establishments.cityId,
        name: establishments.name,
        description: establishments.description,
        neighborhood: establishments.neighborhood,
        cityName: cities.name,
        categoryId: establishments.categoryId,
      })
      .from(establishments)
      .innerJoin(cities, eq(establishments.cityId, cities.id))
      .where(
        and(
          eq(establishments.id, establishmentId),
          isNull(establishments.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    const category = await this.resolveCategoryContext(row.categoryId);

    const attributeRows = await this.drizzleService.db
      .select({ name: attributes.name })
      .from(establishmentAttributes)
      .innerJoin(attributes, eq(establishmentAttributes.attributeId, attributes.id))
      .where(eq(establishmentAttributes.establishmentId, establishmentId));

    return {
      establishmentId: row.establishmentId,
      cityId: row.cityId,
      name: row.name,
      description: row.description,
      neighborhood: row.neighborhood,
      cityName: row.cityName,
      category,
      attributeNames: attributeRows.map((attribute) => attribute.name),
      synonyms: [],
    };
  }

  async findAttributeIdsBySlugs(
    slugs: string[],
  ): Promise<Map<string, string>> {
    if (slugs.length === 0) {
      return new Map();
    }

    const rows = await this.drizzleService.db
      .select({ id: attributes.id, slug: attributes.slug })
      .from(attributes)
      .where(and(isNull(attributes.deletedAt)));

    return new Map(
      rows
        .filter((row) => slugs.includes(row.slug.toLowerCase()))
        .map((row) => [row.slug.toLowerCase(), row.id]),
    );
  }

  async findSynonymsForCategoryIds(
    categoryIds: string[],
    cityId: string,
  ): Promise<string[]> {
    if (categoryIds.length === 0) {
      return [];
    }

    const rows = await this.drizzleService.db
      .select({ term: taxonomySynonyms.term })
      .from(taxonomySynonyms)
      .where(
        and(
          eq(taxonomySynonyms.kind, 'CATEGORY'),
          inArray(taxonomySynonyms.targetId, categoryIds),
          isNull(taxonomySynonyms.deletedAt),
          or(
            isNull(taxonomySynonyms.cityId),
            eq(taxonomySynonyms.cityId, cityId),
          ),
        ),
      )
      .orderBy(
        sql`CASE WHEN ${taxonomySynonyms.cityId} IS NULL THEN 0 ELSE 1 END`,
        taxonomySynonyms.term,
      );

    return rows.map((row) => row.term);
  }

  private async resolveCategoryContext(
    categoryId: string | null,
  ): Promise<CategoryContext> {
    if (!categoryId) {
      return {
        categoryId: null,
        categorySlug: null,
        categoryName: null,
        subcategoryId: null,
        subcategorySlug: null,
        subcategoryName: null,
        legacyEnum: null,
      };
    }

    const [selected] = await this.drizzleService.db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        parentId: categories.parentId,
        legacyEnum: categories.legacyEnum,
      })
      .from(categories)
      .where(and(eq(categories.id, categoryId), isNull(categories.deletedAt)))
      .limit(1);

    if (!selected) {
      return {
        categoryId,
        categorySlug: null,
        categoryName: null,
        subcategoryId: null,
        subcategorySlug: null,
        subcategoryName: null,
        legacyEnum: null,
      };
    }

    if (!selected.parentId) {
      return {
        categoryId: selected.id,
        categorySlug: selected.slug,
        categoryName: selected.name,
        subcategoryId: null,
        subcategorySlug: null,
        subcategoryName: null,
        legacyEnum: selected.legacyEnum,
      };
    }

    const [root] = await this.drizzleService.db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        legacyEnum: categories.legacyEnum,
      })
      .from(categories)
      .where(and(eq(categories.id, selected.parentId), isNull(categories.deletedAt)))
      .limit(1);

    return {
      categoryId: root?.id ?? selected.id,
      categorySlug: root?.slug ?? selected.slug,
      categoryName: root?.name ?? selected.name,
      subcategoryId: selected.id,
      subcategorySlug: selected.slug,
      subcategoryName: selected.name,
      legacyEnum: root?.legacyEnum ?? selected.legacyEnum,
    };
  }
}
