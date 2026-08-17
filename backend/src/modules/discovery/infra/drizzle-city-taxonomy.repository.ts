import { Injectable } from '@nestjs/common';
import {
  and,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentAttributes } from '~/core/database/schema/establishment-semantic.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import {
  attributes,
  categories,
  categoryAttributes,
  cityTaxonomyActivations,
  taxonomySynonyms,
} from '~/core/database/schema/taxonomy.schema';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import {
  CityTaxonomyRepository,
  CityTaxonomySlugDuplicateError,
  CityTaxonomySynonymDuplicateError,
  type Paginated,
  type EffectiveAttributeForCategoryRow,
  type EffectiveCategoryTreeRow,
  type ScopedAttributeRow,
  type ScopedCategoryRow,
  type ScopedSynonymRow,
  type TaxonomyScope,
  type TaxonomyTargetKind,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import type {
  AttributeWriteInput,
  CategoryDependencies,
  CategoryWriteInput,
  ListAttributesQuery,
  ListCategoriesQuery,
  ListSynonymsQuery,
  SynonymWriteInput,
} from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import {
  buildActiveInCityExpression,
  buildEffectiveChildCategoryPredicate,
  buildEffectiveSynonymPredicate,
  buildEffectiveTaxonomyPredicate,
  buildScopedAttributeVisibilityPredicate,
  buildScopedCategoryVisibilityPredicate,
  buildTaxonomyScopeExpression,
} from '~/modules/discovery/infra/city-taxonomy-effective.sql';

@Injectable()
export class DrizzleCityTaxonomyRepository extends CityTaxonomyRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listEffectiveCategories(
    cityId: string,
    query: ListCategoriesQuery,
  ): Promise<Paginated<ScopedCategoryRow>> {
    const conditions = this.buildEffectiveCategoryListConditions(cityId, query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);
    const scope = buildTaxonomyScopeExpression(categories);
    const activeInCity = buildActiveInCityExpression(
      categories,
      'CATEGORY',
      cityId,
    );

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(categories)
        .where(whereClause),
      this.drizzleService.db
        .select({
          id: categories.id,
          parentId: categories.parentId,
          cityId: categories.cityId,
          slug: categories.slug,
          name: categories.name,
          legacyEnum: categories.legacyEnum,
          sortOrder: categories.sortOrder,
          isActive: categories.isActive,
          createdAt: categories.createdAt,
          updatedAt: categories.updatedAt,
          scope,
          activeInCity,
        })
        .from(categories)
        .where(whereClause)
        .orderBy(categories.sortOrder, categories.name)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.count ?? 0;
    const data = rows.map((row) => this.toScopedCategoryRow(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async listEffectiveAttributes(
    cityId: string,
    query: ListAttributesQuery,
  ): Promise<Paginated<ScopedAttributeRow>> {
    const conditions = this.buildEffectiveAttributeListConditions(cityId, query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);
    const scope = buildTaxonomyScopeExpression(attributes);
    const activeInCity = buildActiveInCityExpression(
      attributes,
      'ATTRIBUTE',
      cityId,
    );
    const linkedCountSubquery = sql<number>`(
      select count(*)::int
      from ${categoryAttributes}
      where ${categoryAttributes.attributeId} = ${attributes.id}
    )`;

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(attributes)
        .where(whereClause),
      this.drizzleService.db
        .select({
          id: attributes.id,
          cityId: attributes.cityId,
          slug: attributes.slug,
          name: attributes.name,
          isActive: attributes.isActive,
          linkedCategoryCount: linkedCountSubquery,
          createdAt: attributes.createdAt,
          updatedAt: attributes.updatedAt,
          scope,
          activeInCity,
        })
        .from(attributes)
        .where(whereClause)
        .orderBy(attributes.name)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.count ?? 0;
    const data = rows.map((row) => this.toScopedAttributeRow(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async listEffectiveCategoryTree(
    cityId: string,
  ): Promise<EffectiveCategoryTreeRow[]> {
    const scope = buildTaxonomyScopeExpression(categories);

    const rows = await this.drizzleService.db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        parentId: categories.parentId,
        scope,
      })
      .from(categories)
      .where(buildEffectiveTaxonomyPredicate(categories, 'CATEGORY', cityId))
      .orderBy(categories.sortOrder, categories.name);

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      parentId: row.parentId,
      scope: row.scope,
    }));
  }

  async listEffectiveAttributesForCategories(
    cityId: string,
    categoryIds: string[],
  ): Promise<EffectiveAttributeForCategoryRow[]> {
    if (categoryIds.length === 0) {
      return [];
    }

    const scope = buildTaxonomyScopeExpression(attributes);
    const categoryIdsAggregation = sql<string[]>`array_agg(distinct ${categoryAttributes.categoryId})`;

    const rows = await this.drizzleService.db
      .select({
        id: attributes.id,
        name: attributes.name,
        slug: attributes.slug,
        scope,
        categoryIds: categoryIdsAggregation,
      })
      .from(attributes)
      .innerJoin(
        categoryAttributes,
        eq(categoryAttributes.attributeId, attributes.id),
      )
      .where(
        and(
          buildEffectiveTaxonomyPredicate(attributes, 'ATTRIBUTE', cityId),
          inArray(categoryAttributes.categoryId, categoryIds),
        ),
      )
      .groupBy(
        attributes.id,
        attributes.name,
        attributes.slug,
        attributes.cityId,
      )
      .orderBy(attributes.name);

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      scope: row.scope,
      categoryIds: row.categoryIds ?? [],
    }));
  }

  async listCitySynonyms(
    cityId: string,
    query: ListSynonymsQuery,
  ): Promise<Paginated<ScopedSynonymRow>> {
    const conditions = this.buildCitySynonymListConditions(cityId, query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);
    const targetName = sql<string>`coalesce(${categories.name}, ${attributes.name}, '')`;
    const scope = sql<TaxonomyScope>`CASE WHEN ${taxonomySynonyms.cityId} IS NULL THEN 'GLOBAL' ELSE 'LOCAL' END`;

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(taxonomySynonyms)
        .where(whereClause),
      this.drizzleService.db
        .select({
          id: taxonomySynonyms.id,
          kind: taxonomySynonyms.kind,
          targetId: taxonomySynonyms.targetId,
          targetName,
          term: taxonomySynonyms.term,
          cityId: taxonomySynonyms.cityId,
          createdAt: taxonomySynonyms.createdAt,
          updatedAt: taxonomySynonyms.updatedAt,
          scope,
        })
        .from(taxonomySynonyms)
        .leftJoin(
          categories,
          and(
            eq(taxonomySynonyms.kind, 'CATEGORY'),
            eq(taxonomySynonyms.targetId, categories.id),
            isNull(categories.deletedAt),
          ),
        )
        .leftJoin(
          attributes,
          and(
            eq(taxonomySynonyms.kind, 'ATTRIBUTE'),
            eq(taxonomySynonyms.targetId, attributes.id),
            isNull(attributes.deletedAt),
          ),
        )
        .where(whereClause)
        .orderBy(taxonomySynonyms.term)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.count ?? 0;
    const data = rows.map((row) => this.toScopedSynonymRow(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async findScopedCategory(
    id: string,
    cityId: string,
  ): Promise<ScopedCategoryRow | null> {
    const scope = buildTaxonomyScopeExpression(categories);
    const activeInCity = buildActiveInCityExpression(
      categories,
      'CATEGORY',
      cityId,
    );

    const rows = await this.drizzleService.db
      .select({
        id: categories.id,
        parentId: categories.parentId,
        cityId: categories.cityId,
        slug: categories.slug,
        name: categories.name,
        legacyEnum: categories.legacyEnum,
        sortOrder: categories.sortOrder,
        isActive: categories.isActive,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
        scope,
        activeInCity,
      })
      .from(categories)
      .where(
        and(
          eq(categories.id, id),
          buildScopedCategoryVisibilityPredicate(cityId),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toScopedCategoryRow(row) : null;
  }

  async findCategoryNativeCityId(
    id: string,
  ): Promise<string | null | undefined> {
    const rows = await this.drizzleService.db
      .select({ cityId: categories.cityId })
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return undefined;
    }

    return row.cityId;
  }

  async findScopedAttribute(
    id: string,
    cityId: string,
  ): Promise<ScopedAttributeRow | null> {
    const scope = buildTaxonomyScopeExpression(attributes);
    const activeInCity = buildActiveInCityExpression(
      attributes,
      'ATTRIBUTE',
      cityId,
    );
    const linkedCountSubquery = sql<number>`(
      select count(*)::int
      from ${categoryAttributes}
      where ${categoryAttributes.attributeId} = ${attributes.id}
    )`;

    const rows = await this.drizzleService.db
      .select({
        id: attributes.id,
        cityId: attributes.cityId,
        slug: attributes.slug,
        name: attributes.name,
        isActive: attributes.isActive,
        linkedCategoryCount: linkedCountSubquery,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
        scope,
        activeInCity,
      })
      .from(attributes)
      .where(
        and(
          eq(attributes.id, id),
          buildScopedAttributeVisibilityPredicate(cityId),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toScopedAttributeRow(row) : null;
  }

  async findLocalCategoryBySlug(
    cityId: string,
    slug: string,
    excludeId?: string,
  ): Promise<ScopedCategoryRow | null> {
    const normalizedSlug = normalizeTaxonomySlug(slug);
    const conditions: SQL[] = [
      eq(categories.cityId, cityId),
      sql`lower(${categories.slug}) = lower(${normalizedSlug})`,
      isNull(categories.deletedAt),
    ];

    if (excludeId) {
      conditions.push(ne(categories.id, excludeId));
    }

    const rows = await this.drizzleService.db
      .select()
      .from(categories)
      .where(and(...conditions))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toScopedCategoryRow({
      ...row,
      scope: 'LOCAL',
      activeInCity: row.isActive,
    });
  }

  async findLocalAttributeBySlug(
    cityId: string,
    slug: string,
    excludeId?: string,
  ): Promise<ScopedAttributeRow | null> {
    const normalizedSlug = normalizeTaxonomySlug(slug);
    const conditions: SQL[] = [
      eq(attributes.cityId, cityId),
      sql`lower(${attributes.slug}) = lower(${normalizedSlug})`,
      isNull(attributes.deletedAt),
    ];

    if (excludeId) {
      conditions.push(ne(attributes.id, excludeId));
    }

    const rows = await this.drizzleService.db
      .select()
      .from(attributes)
      .where(and(...conditions))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toScopedAttributeRow({
      ...row,
      linkedCategoryCount: 0,
      scope: 'LOCAL',
      activeInCity: row.isActive,
    });
  }

  async createLocalCategory(
    cityId: string,
    input: CategoryWriteInput,
  ): Promise<ScopedCategoryRow> {
    const slug = normalizeTaxonomySlug(input.slug);

    if (await this.findLocalCategoryBySlug(cityId, slug)) {
      throw new CityTaxonomySlugDuplicateError();
    }

    const rows = await this.drizzleService.db
      .insert(categories)
      .values({
        cityId,
        parentId: input.parentId,
        slug,
        name: input.name.trim(),
        legacyEnum: input.legacyEnum ?? null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Local category insert returned no row');
    }

    return this.toScopedCategoryRow({
      ...row,
      scope: 'LOCAL',
      activeInCity: row.isActive,
    });
  }

  async updateLocalCategory(
    id: string,
    cityId: string,
    input: CategoryWriteInput,
  ): Promise<ScopedCategoryRow> {
    const slug = normalizeTaxonomySlug(input.slug);

    if (await this.findLocalCategoryBySlug(cityId, slug, id)) {
      throw new CityTaxonomySlugDuplicateError();
    }

    const rows = await this.drizzleService.db
      .update(categories)
      .set({
        parentId: input.parentId,
        slug,
        name: input.name.trim(),
        legacyEnum: input.legacyEnum ?? null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(categories.id, id),
          eq(categories.cityId, cityId),
          isNull(categories.deletedAt),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Local category update returned no row');
    }

    return this.toScopedCategoryRow({
      ...row,
      scope: 'LOCAL',
      activeInCity: row.isActive,
    });
  }

  async setLocalCategoryActive(
    id: string,
    cityId: string,
    isActive: boolean,
  ): Promise<ScopedCategoryRow | null> {
    const rows = await this.drizzleService.db
      .update(categories)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(categories.id, id),
          eq(categories.cityId, cityId),
          isNull(categories.deletedAt),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toScopedCategoryRow({
      ...row,
      scope: 'LOCAL',
      activeInCity: row.isActive,
    });
  }

  async deleteLocalCategory(id: string, cityId: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(categories)
      .set({
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(categories.id, id),
          eq(categories.cityId, cityId),
          isNull(categories.deletedAt),
        ),
      )
      .returning({ id: categories.id });

    return rows.length > 0;
  }

  async createLocalAttribute(
    cityId: string,
    input: AttributeWriteInput,
  ): Promise<ScopedAttributeRow> {
    const slug = normalizeTaxonomySlug(input.slug);

    if (await this.findLocalAttributeBySlug(cityId, slug)) {
      throw new CityTaxonomySlugDuplicateError();
    }

    const rows = await this.drizzleService.db
      .insert(attributes)
      .values({
        cityId,
        slug,
        name: input.name.trim(),
        isActive: input.isActive ?? true,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Local attribute insert returned no row');
    }

    return this.toScopedAttributeRow({
      ...row,
      linkedCategoryCount: 0,
      scope: 'LOCAL',
      activeInCity: row.isActive,
    });
  }

  async updateLocalAttribute(
    id: string,
    cityId: string,
    input: AttributeWriteInput,
  ): Promise<ScopedAttributeRow> {
    const slug = normalizeTaxonomySlug(input.slug);

    if (await this.findLocalAttributeBySlug(cityId, slug, id)) {
      throw new CityTaxonomySlugDuplicateError();
    }

    const rows = await this.drizzleService.db
      .update(attributes)
      .set({
        slug,
        name: input.name.trim(),
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(attributes.id, id),
          eq(attributes.cityId, cityId),
          isNull(attributes.deletedAt),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Local attribute update returned no row');
    }

    const existing = await this.findScopedAttribute(id, cityId);
    return (
      existing ??
      this.toScopedAttributeRow({
        ...row,
        linkedCategoryCount: 0,
        scope: 'LOCAL',
        activeInCity: row.isActive,
      })
    );
  }

  async setLocalAttributeActive(
    id: string,
    cityId: string,
    isActive: boolean,
  ): Promise<ScopedAttributeRow | null> {
    const rows = await this.drizzleService.db
      .update(attributes)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(attributes.id, id),
          eq(attributes.cityId, cityId),
          isNull(attributes.deletedAt),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.findScopedAttribute(id, cityId);
  }

  async deleteLocalAttribute(id: string, cityId: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(attributes)
      .set({
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(attributes.id, id),
          eq(attributes.cityId, cityId),
          isNull(attributes.deletedAt),
        ),
      )
      .returning({ id: attributes.id });

    return rows.length > 0;
  }

  async setLocalAttributeCategories(
    attributeId: string,
    _cityId: string,
    categoryIds: string[],
  ): Promise<void> {
    const uniqueCategoryIds = [...new Set(categoryIds)];

    await this.drizzleService.db.transaction(async (tx) => {
      if (uniqueCategoryIds.length === 0) {
        await tx
          .delete(categoryAttributes)
          .where(eq(categoryAttributes.attributeId, attributeId));
        return;
      }

      await tx
        .delete(categoryAttributes)
        .where(
          and(
            eq(categoryAttributes.attributeId, attributeId),
            notInArray(categoryAttributes.categoryId, uniqueCategoryIds),
          ),
        );

      await tx
        .insert(categoryAttributes)
        .values(
          uniqueCategoryIds.map((categoryId) => ({
            categoryId,
            attributeId,
          })),
        )
        .onConflictDoNothing();
    });
  }

  async createLocalSynonym(
    cityId: string,
    input: SynonymWriteInput,
  ): Promise<ScopedSynonymRow> {
    const term = input.term.trim();

    if (await this.findLocalSynonymByTerm(cityId, input.kind, input.targetId, term)) {
      throw new CityTaxonomySynonymDuplicateError();
    }

    const rows = await this.drizzleService.db
      .insert(taxonomySynonyms)
      .values({
        cityId,
        kind: input.kind,
        targetId: input.targetId,
        term,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Local synonym insert returned no row');
    }

    const listed = await this.listCitySynonyms(cityId, {
      page: 1,
      limit: 1,
      search: row.term,
      kind: row.kind,
    });

    const created = listed.data.find((item) => item.id === row.id);
    if (created) {
      return created;
    }

    return {
      id: row.id,
      kind: row.kind,
      targetId: row.targetId,
      targetName: '',
      term: row.term,
      cityId: row.cityId,
      scope: 'LOCAL',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async deleteLocalSynonym(id: string, cityId: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(taxonomySynonyms)
      .set({
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(taxonomySynonyms.id, id),
          eq(taxonomySynonyms.cityId, cityId),
          isNull(taxonomySynonyms.deletedAt),
        ),
      )
      .returning({ id: taxonomySynonyms.id });

    return rows.length > 0;
  }

  async setActivation(
    cityId: string,
    kind: TaxonomyTargetKind,
    targetId: string,
    isActive: boolean,
  ): Promise<void> {
    await this.drizzleService.db
      .insert(cityTaxonomyActivations)
      .values({
        cityId,
        targetKind: kind,
        targetId,
        isActive,
      })
      .onConflictDoUpdate({
        target: [
          cityTaxonomyActivations.cityId,
          cityTaxonomyActivations.targetKind,
          cityTaxonomyActivations.targetId,
        ],
        set: {
          isActive,
          updatedAt: new Date(),
        },
      });
  }

  async countCityDependencies(
    kind: TaxonomyTargetKind,
    targetId: string,
    cityId: string,
  ): Promise<CategoryDependencies> {
    if (kind === 'CATEGORY') {
      const [childrenRows, establishmentRows] = await Promise.all([
        this.drizzleService.db
          .select({ count: sql<number>`count(*)::int` })
          .from(categories)
          .where(buildEffectiveChildCategoryPredicate(targetId, cityId)),
        this.drizzleService.db
          .select({ count: sql<number>`count(*)::int` })
          .from(establishments)
          .where(
            and(
              eq(establishments.categoryId, targetId),
              eq(establishments.cityId, cityId),
              isNull(establishments.deletedAt),
            ),
          ),
      ]);

      return {
        children: childrenRows[0]?.count ?? 0,
        establishments: establishmentRows[0]?.count ?? 0,
      };
    }

    const [linkedCategoryRows, establishmentRows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(categoryAttributes)
        .where(eq(categoryAttributes.attributeId, targetId)),
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(establishmentAttributes)
        .innerJoin(
          establishments,
          eq(establishmentAttributes.establishmentId, establishments.id),
        )
        .where(
          and(
            eq(establishmentAttributes.attributeId, targetId),
            eq(establishments.cityId, cityId),
            isNull(establishments.deletedAt),
          ),
        ),
    ]);

    return {
      children: linkedCategoryRows[0]?.count ?? 0,
      establishments: establishmentRows[0]?.count ?? 0,
    };
  }

  private async findLocalSynonymByTerm(
    cityId: string,
    kind: 'CATEGORY' | 'ATTRIBUTE',
    targetId: string,
    term: string,
    excludeId?: string,
  ): Promise<ScopedSynonymRow | null> {
    const conditions: SQL[] = [
      eq(taxonomySynonyms.cityId, cityId),
      eq(taxonomySynonyms.kind, kind),
      eq(taxonomySynonyms.targetId, targetId),
      sql`lower(${taxonomySynonyms.term}) = lower(${term})`,
      isNull(taxonomySynonyms.deletedAt),
    ];

    if (excludeId) {
      conditions.push(ne(taxonomySynonyms.id, excludeId));
    }

    const rows = await this.drizzleService.db
      .select()
      .from(taxonomySynonyms)
      .where(and(...conditions))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      kind: row.kind,
      targetId: row.targetId,
      targetName: '',
      term: row.term,
      cityId: row.cityId,
      scope: 'LOCAL',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private buildEffectiveCategoryListConditions(
    cityId: string,
    query: ListCategoriesQuery,
  ): SQL[] {
    const conditions: SQL[] = [
      buildEffectiveTaxonomyPredicate(categories, 'CATEGORY', cityId),
    ];

    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(ilike(categories.name, pattern), ilike(categories.slug, pattern))!,
      );
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(categories.isActive, query.isActive));
    }

    if (query.level === 'root') {
      conditions.push(isNull(categories.parentId));
    } else if (query.level === 'child') {
      conditions.push(isNotNull(categories.parentId));
    }

    return conditions;
  }

  private buildEffectiveAttributeListConditions(
    cityId: string,
    query: ListAttributesQuery,
  ): SQL[] {
    const conditions: SQL[] = [
      buildEffectiveTaxonomyPredicate(attributes, 'ATTRIBUTE', cityId),
    ];

    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(ilike(attributes.name, pattern), ilike(attributes.slug, pattern))!,
      );
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(attributes.isActive, query.isActive));
    }

    return conditions;
  }

  private buildCitySynonymListConditions(
    cityId: string,
    query: ListSynonymsQuery,
  ): SQL[] {
    const conditions: SQL[] = [buildEffectiveSynonymPredicate(cityId)];

    if (query.search) {
      conditions.push(ilike(taxonomySynonyms.term, `%${query.search}%`));
    }

    if (query.kind) {
      conditions.push(eq(taxonomySynonyms.kind, query.kind));
    }

    return conditions;
  }

  private toScopedCategoryRow(row: {
    id: string;
    parentId: string | null;
    cityId: string | null;
    slug: string;
    name: string;
    legacyEnum: string | null;
    sortOrder: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    scope: TaxonomyScope;
    activeInCity: boolean;
  }): ScopedCategoryRow {
    return {
      id: row.id,
      parentId: row.parentId,
      slug: row.slug,
      name: row.name,
      legacyEnum: row.legacyEnum,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      scope: row.scope,
      cityId: row.cityId,
      activeInCity: row.activeInCity,
    };
  }

  private toScopedAttributeRow(row: {
    id: string;
    cityId: string | null;
    slug: string;
    name: string;
    isActive: boolean;
    linkedCategoryCount: number;
    createdAt: Date;
    updatedAt: Date;
    scope: TaxonomyScope;
    activeInCity: boolean;
  }): ScopedAttributeRow {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      isActive: row.isActive,
      linkedCategoryCount: row.linkedCategoryCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      scope: row.scope,
      cityId: row.cityId,
      activeInCity: row.activeInCity,
    };
  }

  private toScopedSynonymRow(row: {
    id: string;
    kind: 'CATEGORY' | 'ATTRIBUTE';
    targetId: string;
    targetName: string;
    term: string;
    cityId: string | null;
    createdAt: Date;
    updatedAt: Date;
    scope: TaxonomyScope;
  }): ScopedSynonymRow {
    return {
      id: row.id,
      kind: row.kind,
      targetId: row.targetId,
      targetName: row.targetName,
      term: row.term,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      scope: row.scope,
      cityId: row.cityId,
    };
  }
}
