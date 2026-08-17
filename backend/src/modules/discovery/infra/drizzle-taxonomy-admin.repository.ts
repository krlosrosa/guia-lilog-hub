import { Injectable } from '@nestjs/common';
import {
  and,
  eq,
  ilike,
  isNotNull,
  isNull,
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
import { establishments } from '~/core/database/schema/establishments.schema';
import {
  attributes,
  categories,
  categoryAttributes,
  taxonomySynonyms,
} from '~/core/database/schema/taxonomy.schema';
import {
  TaxonomyAdminRepository,
  type AttributeRow,
  type AttributeWriteInput,
  type CategoryDependencies,
  type CategoryRow,
  type CategoryWriteInput,
  type ListAttributesQuery,
  type ListCategoriesQuery,
  type ListSynonymsQuery,
  type Paginated,
  type SynonymRow,
  type SynonymWriteInput,
} from '~/modules/discovery/domain/taxonomy-admin-repository.port';

@Injectable()
export class DrizzleTaxonomyAdminRepository extends TaxonomyAdminRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listCategories(
    query: ListCategoriesQuery,
  ): Promise<Paginated<CategoryRow>> {
    const conditions = this.buildCategoryListConditions(query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);

    const [countRows, rows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(categories)
        .where(whereClause),
      this.drizzleService.db
        .select()
        .from(categories)
        .where(whereClause)
        .orderBy(categories.sortOrder, categories.name)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.count ?? 0;
    const data = rows.map((row) => this.toCategoryRow(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async findCategoryById(id: string): Promise<CategoryRow | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? this.toCategoryRow(row) : null;
  }

  async findCategoryBySlug(slug: string): Promise<CategoryRow | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(categories)
      .where(
        and(
          sql`lower(${categories.slug}) = lower(${slug})`,
          isNull(categories.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toCategoryRow(row) : null;
  }

  async createCategory(input: CategoryWriteInput): Promise<CategoryRow> {
    const rows = await this.drizzleService.db
      .insert(categories)
      .values({
        parentId: input.parentId,
        slug: input.slug,
        name: input.name,
        legacyEnum: input.legacyEnum ?? null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Category insert returned no row');
    }

    return this.toCategoryRow(row);
  }

  async updateCategory(
    id: string,
    input: CategoryWriteInput,
  ): Promise<CategoryRow> {
    const rows = await this.drizzleService.db
      .update(categories)
      .set({
        parentId: input.parentId,
        slug: input.slug,
        name: input.name,
        legacyEnum: input.legacyEnum ?? null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Category update returned no row');
    }

    return this.toCategoryRow(row);
  }

  async setCategoryActive(
    id: string,
    isActive: boolean,
  ): Promise<CategoryRow | null> {
    const rows = await this.drizzleService.db
      .update(categories)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning();

    const row = rows[0];
    return row ? this.toCategoryRow(row) : null;
  }

  async deleteCategory(id: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(categories)
      .set({
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning({ id: categories.id });

    return rows.length > 0;
  }

  async countCategoryDependencies(id: string): Promise<CategoryDependencies> {
    const [childrenRows, establishmentRows] = await Promise.all([
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(categories)
        .where(
          and(
            eq(categories.parentId, id),
            eq(categories.isActive, true),
            isNull(categories.deletedAt),
          ),
        ),
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(establishments)
        .where(
          and(
            eq(establishments.categoryId, id),
            isNull(establishments.deletedAt),
          ),
        ),
    ]);

    return {
      children: childrenRows[0]?.count ?? 0,
      establishments: establishmentRows[0]?.count ?? 0,
    };
  }

  async listDescendantCategoryIds(id: string): Promise<string[]> {
    const result = await this.drizzleService.db.execute<{ id: string }>(sql`
      WITH RECURSIVE descendants AS (
        SELECT ${categories.id} AS id, 1 AS depth
        FROM ${categories}
        WHERE ${categories.parentId} = ${id}
          AND ${categories.deletedAt} IS NULL
        UNION ALL
        SELECT child.id, parent.depth + 1
        FROM ${categories} AS child
        INNER JOIN descendants AS parent ON child.parent_id = parent.id
        WHERE child.deleted_at IS NULL
          AND parent.depth < 10
      )
      SELECT id FROM descendants
    `);

    return result.rows.map((row) => row.id);
  }

  async listAttributes(
    query: ListAttributesQuery,
  ): Promise<Paginated<AttributeRow>> {
    const conditions = this.buildAttributeListConditions(query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);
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
          slug: attributes.slug,
          name: attributes.name,
          isActive: attributes.isActive,
          linkedCategoryCount: linkedCountSubquery,
          createdAt: attributes.createdAt,
          updatedAt: attributes.updatedAt,
        })
        .from(attributes)
        .where(whereClause)
        .orderBy(attributes.name)
        .limit(query.limit)
        .offset(skip),
    ]);

    const total = countRows[0]?.count ?? 0;
    const data = rows.map((row) => this.toAttributeRow(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async findAttributeById(id: string): Promise<AttributeRow | null> {
    const linkedCountSubquery = sql<number>`(
      select count(*)::int
      from ${categoryAttributes}
      where ${categoryAttributes.attributeId} = ${attributes.id}
    )`;

    const rows = await this.drizzleService.db
      .select({
        id: attributes.id,
        slug: attributes.slug,
        name: attributes.name,
        isActive: attributes.isActive,
        linkedCategoryCount: linkedCountSubquery,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
      })
      .from(attributes)
      .where(and(eq(attributes.id, id), isNull(attributes.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? this.toAttributeRow(row) : null;
  }

  async findAttributeBySlug(slug: string): Promise<AttributeRow | null> {
    const linkedCountSubquery = sql<number>`(
      select count(*)::int
      from ${categoryAttributes}
      where ${categoryAttributes.attributeId} = ${attributes.id}
    )`;

    const rows = await this.drizzleService.db
      .select({
        id: attributes.id,
        slug: attributes.slug,
        name: attributes.name,
        isActive: attributes.isActive,
        linkedCategoryCount: linkedCountSubquery,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
      })
      .from(attributes)
      .where(
        and(
          sql`lower(${attributes.slug}) = lower(${slug})`,
          isNull(attributes.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toAttributeRow(row) : null;
  }

  async createAttribute(input: AttributeWriteInput): Promise<AttributeRow> {
    const rows = await this.drizzleService.db
      .insert(attributes)
      .values({
        slug: input.slug,
        name: input.name,
        isActive: input.isActive ?? true,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Attribute insert returned no row');
    }

    return this.toAttributeRow({ ...row, linkedCategoryCount: 0 });
  }

  async updateAttribute(
    id: string,
    input: AttributeWriteInput,
  ): Promise<AttributeRow> {
    const rows = await this.drizzleService.db
      .update(attributes)
      .set({
        slug: input.slug,
        name: input.name,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(and(eq(attributes.id, id), isNull(attributes.deletedAt)))
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Attribute update returned no row');
    }

    const existing = await this.findAttributeById(id);
    return existing ?? this.toAttributeRow({ ...row, linkedCategoryCount: 0 });
  }

  async setAttributeActive(
    id: string,
    isActive: boolean,
  ): Promise<AttributeRow | null> {
    const rows = await this.drizzleService.db
      .update(attributes)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(attributes.id, id), isNull(attributes.deletedAt)))
      .returning();

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.findAttributeById(id);
  }

  async setAttributeCategories(
    attributeId: string,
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

      if (uniqueCategoryIds.length > 0) {
        await tx
          .insert(categoryAttributes)
          .values(
            uniqueCategoryIds.map((categoryId) => ({
              categoryId,
              attributeId,
            })),
          )
          .onConflictDoNothing();
      }
    });
  }

  async listSynonyms(
    query: ListSynonymsQuery,
  ): Promise<Paginated<SynonymRow>> {
    const conditions = this.buildSynonymListConditions(query);
    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);
    const targetName = sql<string>`coalesce(${categories.name}, ${attributes.name}, '')`;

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
          createdAt: taxonomySynonyms.createdAt,
          updatedAt: taxonomySynonyms.updatedAt,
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
    const data = rows.map((row) => this.toSynonymRow(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  async findSynonymById(id: string): Promise<SynonymRow | null> {
    const targetName = sql<string>`coalesce(${categories.name}, ${attributes.name}, '')`;

    const rows = await this.drizzleService.db
      .select({
        id: taxonomySynonyms.id,
        kind: taxonomySynonyms.kind,
        targetId: taxonomySynonyms.targetId,
        targetName,
        term: taxonomySynonyms.term,
        createdAt: taxonomySynonyms.createdAt,
        updatedAt: taxonomySynonyms.updatedAt,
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
      .where(
        and(eq(taxonomySynonyms.id, id), isNull(taxonomySynonyms.deletedAt)),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toSynonymRow(row) : null;
  }

  async createSynonym(input: SynonymWriteInput): Promise<SynonymRow> {
    const rows = await this.drizzleService.db
      .insert(taxonomySynonyms)
      .values({
        kind: input.kind,
        targetId: input.targetId,
        term: input.term,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Synonym insert returned no row');
    }

    const listed = await this.listSynonyms({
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
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async deleteSynonym(id: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .update(taxonomySynonyms)
      .set({
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(eq(taxonomySynonyms.id, id), isNull(taxonomySynonyms.deletedAt)),
      )
      .returning({ id: taxonomySynonyms.id });

    return rows.length > 0;
  }

  private buildCategoryListConditions(query: ListCategoriesQuery): SQL[] {
    const conditions: SQL[] = [isNull(categories.deletedAt)];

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

  private buildAttributeListConditions(query: ListAttributesQuery): SQL[] {
    const conditions: SQL[] = [isNull(attributes.deletedAt)];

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

  private buildSynonymListConditions(query: ListSynonymsQuery): SQL[] {
    const conditions: SQL[] = [isNull(taxonomySynonyms.deletedAt)];

    if (query.search) {
      conditions.push(ilike(taxonomySynonyms.term, `%${query.search}%`));
    }

    if (query.kind) {
      conditions.push(eq(taxonomySynonyms.kind, query.kind));
    }

    return conditions;
  }

  private toCategoryRow(row: typeof categories.$inferSelect): CategoryRow {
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
    };
  }

  private toAttributeRow(row: {
    id: string;
    slug: string;
    name: string;
    isActive: boolean;
    linkedCategoryCount: number;
    createdAt: Date;
    updatedAt: Date;
  }): AttributeRow {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      isActive: row.isActive,
      linkedCategoryCount: row.linkedCategoryCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toSynonymRow(row: {
    id: string;
    kind: 'CATEGORY' | 'ATTRIBUTE';
    targetId: string;
    targetName: string;
    term: string;
    createdAt: Date;
    updatedAt: Date;
  }): SynonymRow {
    return {
      id: row.id,
      kind: row.kind,
      targetId: row.targetId,
      targetName: row.targetName,
      term: row.term,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
