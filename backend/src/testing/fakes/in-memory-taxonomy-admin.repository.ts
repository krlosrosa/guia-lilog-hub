import { randomUUID } from 'node:crypto';

import { buildPaginatedResult } from '~/common/pagination/pagination';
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

type CategoryRecord = CategoryRow & { deletedAt: Date | null };
type AttributeRecord = Omit<AttributeRow, 'linkedCategoryCount'> & {
  deletedAt: Date | null;
};
type SynonymRecord = Omit<SynonymRow, 'targetName'> & { deletedAt: Date | null };

export class InMemoryTaxonomyAdminRepository extends TaxonomyAdminRepository {
  private readonly categories = new Map<string, CategoryRecord>();
  private readonly attributes = new Map<string, AttributeRecord>();
  private readonly synonyms = new Map<string, SynonymRecord>();
  private readonly categoryAttributes = new Map<string, Set<string>>();

  seedCategory(input: Partial<CategoryRow> & Pick<CategoryRow, 'slug' | 'name'>) {
    const id = input.id ?? randomUUID();
    const now = new Date();
    const row: CategoryRecord = {
      id,
      parentId: input.parentId ?? null,
      slug: input.slug,
      name: input.name,
      legacyEnum: input.legacyEnum ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
      createdAt: input.createdAt ?? now,
      updatedAt: input.updatedAt ?? now,
      deletedAt: null,
    };
    this.categories.set(id, row);
    return row;
  }

  seedAttribute(input: Partial<AttributeRow> & Pick<AttributeRow, 'slug' | 'name'>) {
    const id = input.id ?? randomUUID();
    const now = new Date();
    const row: AttributeRecord = {
      id,
      slug: input.slug,
      name: input.name,
      isActive: input.isActive ?? true,
      createdAt: input.createdAt ?? now,
      updatedAt: input.updatedAt ?? now,
      deletedAt: null,
    };
    this.attributes.set(id, row);
    return row;
  }

  linkAttributeCategory(attributeId: string, categoryId: string) {
    const links = this.categoryAttributes.get(attributeId) ?? new Set<string>();
    links.add(categoryId);
    this.categoryAttributes.set(attributeId, links);
  }

  countEstablishmentsByCategory(categoryId: string): number {
    return this.countEstablishmentsCallback?.(categoryId) ?? 0;
  }

  countEstablishmentsCallback?: (categoryId: string) => number;

  async listCategories(
    query: ListCategoriesQuery,
  ): Promise<Paginated<CategoryRow>> {
    const rows = [...this.categories.values()].filter((row) => {
      if (row.deletedAt) {
        return false;
      }
      if (query.search) {
        const term = query.search.toLowerCase();
        if (
          !row.name.toLowerCase().includes(term) &&
          !row.slug.toLowerCase().includes(term)
        ) {
          return false;
        }
      }
      if (query.isActive !== undefined && row.isActive !== query.isActive) {
        return false;
      }
      if (query.level === 'root' && row.parentId) {
        return false;
      }
      if (query.level === 'child' && !row.parentId) {
        return false;
      }
      return true;
    });

    rows.sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name));

    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit).map(this.toCategoryRow);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async findCategoryById(id: string): Promise<CategoryRow | null> {
    const row = this.categories.get(id);
    if (!row || row.deletedAt) {
      return null;
    }
    return this.toCategoryRow(row);
  }

  async findCategoryBySlug(slug: string): Promise<CategoryRow | null> {
    const normalized = slug.toLowerCase();
    const row = [...this.categories.values()].find(
      (item) => !item.deletedAt && item.slug.toLowerCase() === normalized,
    );
    return row ? this.toCategoryRow(row) : null;
  }

  async createCategory(input: CategoryWriteInput): Promise<CategoryRow> {
    const now = new Date();
    const id = randomUUID();
    const row: CategoryRecord = {
      id,
      parentId: input.parentId,
      slug: input.slug,
      name: input.name,
      legacyEnum: input.legacyEnum ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.categories.set(id, row);
    return this.toCategoryRow(row);
  }

  async updateCategory(
    id: string,
    input: CategoryWriteInput,
  ): Promise<CategoryRow> {
    const existing = this.categories.get(id);
    if (!existing || existing.deletedAt) {
      throw new Error('Category update returned no row');
    }

    existing.parentId = input.parentId;
    existing.slug = input.slug;
    existing.name = input.name;
    existing.legacyEnum = input.legacyEnum ?? null;
    existing.sortOrder = input.sortOrder ?? 0;
    existing.isActive = input.isActive ?? true;
    existing.updatedAt = new Date();

    return this.toCategoryRow(existing);
  }

  async setCategoryActive(
    id: string,
    isActive: boolean,
  ): Promise<CategoryRow | null> {
    const existing = this.categories.get(id);
    if (!existing || existing.deletedAt) {
      return null;
    }

    existing.isActive = isActive;
    existing.updatedAt = new Date();
    return this.toCategoryRow(existing);
  }

  async deleteCategory(id: string): Promise<boolean> {
    const existing = this.categories.get(id);
    if (!existing || existing.deletedAt) {
      return false;
    }

    existing.deletedAt = new Date();
    existing.updatedAt = new Date();
    return true;
  }

  async countCategoryDependencies(id: string): Promise<CategoryDependencies> {
    const children = [...this.categories.values()].filter(
      (row) =>
        !row.deletedAt && row.parentId === id && row.isActive,
    ).length;
    const establishments = this.countEstablishmentsByCategory(id);

    return { children, establishments };
  }

  async listDescendantCategoryIds(id: string): Promise<string[]> {
    const descendants: string[] = [];
    const queue = [...this.categories.values()]
      .filter((row) => !row.deletedAt && row.parentId === id)
      .map((row) => row.id);

    while (queue.length > 0) {
      const current = queue.shift()!;
      descendants.push(current);
      queue.push(
        ...[...this.categories.values()]
          .filter((row) => !row.deletedAt && row.parentId === current)
          .map((row) => row.id),
      );
    }

    return descendants;
  }

  async listAttributes(
    query: ListAttributesQuery,
  ): Promise<Paginated<AttributeRow>> {
    const rows = [...this.attributes.values()]
      .filter((row) => {
        if (row.deletedAt) {
          return false;
        }
        if (query.search) {
          const term = query.search.toLowerCase();
          if (
            !row.name.toLowerCase().includes(term) &&
            !row.slug.toLowerCase().includes(term)
          ) {
            return false;
          }
        }
        if (query.isActive !== undefined && row.isActive !== query.isActive) {
          return false;
        }
        return true;
      })
      .map((row) => this.toAttributeRow(row));

    rows.sort((left, right) => left.name.localeCompare(right.name));
    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async findAttributeById(id: string): Promise<AttributeRow | null> {
    const row = this.attributes.get(id);
    if (!row || row.deletedAt) {
      return null;
    }
    return this.toAttributeRow(row);
  }

  async findAttributeBySlug(slug: string): Promise<AttributeRow | null> {
    const normalized = slug.toLowerCase();
    const row = [...this.attributes.values()].find(
      (item) => !item.deletedAt && item.slug.toLowerCase() === normalized,
    );
    return row ? this.toAttributeRow(row) : null;
  }

  async createAttribute(input: AttributeWriteInput): Promise<AttributeRow> {
    const now = new Date();
    const id = randomUUID();
    const row: AttributeRecord = {
      id,
      slug: input.slug,
      name: input.name,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.attributes.set(id, row);
    return this.toAttributeRow(row);
  }

  async updateAttribute(
    id: string,
    input: AttributeWriteInput,
  ): Promise<AttributeRow> {
    const existing = this.attributes.get(id);
    if (!existing || existing.deletedAt) {
      throw new Error('Attribute update returned no row');
    }

    existing.slug = input.slug;
    existing.name = input.name;
    existing.isActive = input.isActive ?? true;
    existing.updatedAt = new Date();
    return this.toAttributeRow(existing);
  }

  async setAttributeActive(
    id: string,
    isActive: boolean,
  ): Promise<AttributeRow | null> {
    const existing = this.attributes.get(id);
    if (!existing || existing.deletedAt) {
      return null;
    }

    existing.isActive = isActive;
    existing.updatedAt = new Date();
    return this.toAttributeRow(existing);
  }

  async setAttributeCategories(
    attributeId: string,
    categoryIds: string[],
  ): Promise<void> {
    this.categoryAttributes.set(attributeId, new Set([...new Set(categoryIds)]));
  }

  getAttributeCategoryIds(attributeId: string): string[] {
    return [...(this.categoryAttributes.get(attributeId) ?? [])];
  }

  async listSynonyms(
    query: ListSynonymsQuery,
  ): Promise<Paginated<SynonymRow>> {
    const rows = [...this.synonyms.values()]
      .filter((row) => {
        if (row.deletedAt) {
          return false;
        }
        if (query.search && !row.term.toLowerCase().includes(query.search.toLowerCase())) {
          return false;
        }
        if (query.kind && row.kind !== query.kind) {
          return false;
        }
        return true;
      })
      .map((row) => this.toSynonymRow(row));

    rows.sort((left, right) => left.term.localeCompare(right.term));
    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async findSynonymById(id: string): Promise<SynonymRow | null> {
    const row = this.synonyms.get(id);
    if (!row || row.deletedAt) {
      return null;
    }
    return this.toSynonymRow(row);
  }

  async createSynonym(input: SynonymWriteInput): Promise<SynonymRow> {
    const now = new Date();
    const id = randomUUID();
    const row: SynonymRecord = {
      id,
      kind: input.kind,
      targetId: input.targetId,
      term: input.term,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.synonyms.set(id, row);
    return this.toSynonymRow(row);
  }

  async deleteSynonym(id: string): Promise<boolean> {
    const existing = this.synonyms.get(id);
    if (!existing || existing.deletedAt) {
      return false;
    }

    existing.deletedAt = new Date();
    existing.updatedAt = new Date();
    return true;
  }

  private toCategoryRow(row: CategoryRecord): CategoryRow {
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

  private toAttributeRow(row: AttributeRecord): AttributeRow {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      isActive: row.isActive,
      linkedCategoryCount: this.categoryAttributes.get(row.id)?.size ?? 0,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toSynonymRow(row: SynonymRecord): SynonymRow {
    const targetName =
      row.kind === 'CATEGORY'
        ? (this.categories.get(row.targetId)?.name ?? '')
        : (this.attributes.get(row.targetId)?.name ?? '');

    return {
      id: row.id,
      kind: row.kind,
      targetId: row.targetId,
      targetName,
      term: row.term,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
