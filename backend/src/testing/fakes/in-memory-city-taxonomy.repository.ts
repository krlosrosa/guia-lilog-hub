import { randomUUID } from 'node:crypto';

import { buildPaginatedResult } from '~/common/pagination/pagination';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import {
  CityTaxonomyRepository,
  CityTaxonomySlugDuplicateError,
  CityTaxonomySynonymDuplicateError,
  type EffectiveAttributeForCategoryRow,
  type EffectiveCategoryTreeRow,
  type Paginated,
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
import type { InMemoryTaxonomyAdminRepository } from '~/testing/fakes/in-memory-taxonomy-admin.repository';

type CategoryRecord = {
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
  deletedAt: Date | null;
};

type ActivationKey = `${string}:${TaxonomyTargetKind}:${string}`;

export class InMemoryCityTaxonomyRepository extends CityTaxonomyRepository {
  private readonly categories = new Map<string, CategoryRecord>();
  private readonly activations = new Map<ActivationKey, boolean>();
  private readonly attributes = new Map<
    string,
    {
      id: string;
      cityId: string | null;
      slug: string;
      name: string;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
      deletedAt: Date | null;
    }
  >();
  private readonly synonyms = new Map<
    string,
    {
      id: string;
      kind: 'CATEGORY' | 'ATTRIBUTE';
      targetId: string;
      targetName: string;
      term: string;
      cityId: string | null;
      createdAt: Date;
      updatedAt: Date;
      deletedAt: Date | null;
    }
  >();
  private readonly categoryAttributes = new Map<string, Set<string>>();

  constructor(
    private readonly taxonomyAdminRepository?: InMemoryTaxonomyAdminRepository,
  ) {
    super();
  }

  countEstablishmentsCallback?: (
    categoryId: string,
    cityId: string,
  ) => number;

  seedGlobalCategory(input: {
    id?: string;
    parentId?: string | null;
    slug: string;
    name: string;
    legacyEnum?: string | null;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    return this.seedCategory({ ...input, cityId: null });
  }

  seedLocalCategory(
    cityId: string,
    input: {
      id?: string;
      parentId?: string | null;
      slug: string;
      name: string;
      legacyEnum?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    },
  ) {
    return this.seedCategory({ ...input, cityId });
  }

  seedGlobalAttribute(input: {
    id?: string;
    slug: string;
    name: string;
    isActive?: boolean;
  }) {
    const id = input.id ?? randomUUID();
    const now = new Date();
    const row = {
      id,
      cityId: null,
      slug: normalizeTaxonomySlug(input.slug),
      name: input.name,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.attributes.set(id, row);

    if (this.taxonomyAdminRepository) {
      this.taxonomyAdminRepository.seedAttribute({
        id,
        slug: row.slug,
        name: row.name,
        isActive: row.isActive,
      });
    }

    return this.toScopedAttributeRow(row, 'any-city');
  }

  seedLocalAttribute(
    cityId: string,
    input: {
      id?: string;
      slug: string;
      name: string;
      isActive?: boolean;
    },
  ) {
    const id = input.id ?? randomUUID();
    const now = new Date();
    const row = {
      id,
      cityId,
      slug: normalizeTaxonomySlug(input.slug),
      name: input.name,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.attributes.set(id, row);
    return this.toScopedAttributeRow(row, cityId);
  }

  linkAttributeCategory(attributeId: string, categoryId: string) {
    const links = this.categoryAttributes.get(attributeId) ?? new Set<string>();
    links.add(categoryId);
    this.categoryAttributes.set(attributeId, links);
  }

  seedCategory(input: {
    id?: string;
    parentId?: string | null;
    cityId: string | null;
    slug: string;
    name: string;
    legacyEnum?: string | null;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    const id = input.id ?? randomUUID();
    const now = new Date();
    const row: CategoryRecord = {
      id,
      parentId: input.parentId ?? null,
      cityId: input.cityId,
      slug: normalizeTaxonomySlug(input.slug),
      name: input.name,
      legacyEnum: input.legacyEnum ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.categories.set(id, row);

    if (input.cityId === null && this.taxonomyAdminRepository) {
      this.taxonomyAdminRepository.seedCategory({
        id,
        parentId: row.parentId,
        slug: row.slug,
        name: row.name,
        legacyEnum: row.legacyEnum,
        sortOrder: row.sortOrder,
        isActive: row.isActive,
      });
    }

    return this.toScopedCategoryRow(row, input.cityId ?? 'any-city');
  }

  async listEffectiveCategories(
    cityId: string,
    query: ListCategoriesQuery,
  ): Promise<Paginated<ScopedCategoryRow>> {
    const rows = [...this.categories.values()]
      .filter((row) => this.isEffectiveCategory(row, cityId))
      .filter((row) => this.matchesCategoryQuery(row, query, cityId))
      .map((row) => this.toScopedCategoryRow(row, cityId));

    rows.sort(
      (left, right) =>
        left.sortOrder - right.sortOrder || left.name.localeCompare(right.name),
    );

    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async listEffectiveCategoryTree(
    cityId: string,
  ): Promise<EffectiveCategoryTreeRow[]> {
    return [...this.categories.values()]
      .filter((row) => this.isEffectiveCategory(row, cityId))
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder ||
          left.name.localeCompare(right.name),
      )
      .map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        parentId: row.parentId,
        scope: row.cityId === null ? ('GLOBAL' as const) : ('LOCAL' as const),
      }));
  }

  async listEffectiveAttributesForCategories(
    cityId: string,
    categoryIds: string[],
  ): Promise<EffectiveAttributeForCategoryRow[]> {
    if (categoryIds.length === 0) {
      return [];
    }

    const categoryIdSet = new Set(categoryIds);
    const rows: EffectiveAttributeForCategoryRow[] = [];

    for (const attribute of this.attributes.values()) {
      if (!this.isEffectiveAttribute(attribute, cityId)) {
        continue;
      }

      const linkedCategoryIds = [
        ...(this.categoryAttributes.get(attribute.id) ?? []),
      ].filter((categoryId) => categoryIdSet.has(categoryId));

      if (linkedCategoryIds.length === 0) {
        continue;
      }

      rows.push({
        id: attribute.id,
        name: attribute.name,
        slug: attribute.slug,
        scope:
          attribute.cityId === null ? ('GLOBAL' as const) : ('LOCAL' as const),
        categoryIds: linkedCategoryIds,
      });
    }

    return rows.sort((left, right) => left.name.localeCompare(right.name));
  }

  async listEffectiveAttributes(
    cityId: string,
    query: ListAttributesQuery,
  ): Promise<Paginated<ScopedAttributeRow>> {
    const rows = [...this.attributes.values()]
      .filter((row) => this.isEffectiveAttribute(row, cityId))
      .filter((row) => {
        if (query.isActive !== undefined) {
          const scoped = this.toScopedAttributeRow(row, cityId);
          if (scoped.activeInCity !== query.isActive) {
            return false;
          }
        }
        if (!query.search) {
          return true;
        }
        const term = query.search.toLowerCase();
        return (
          row.name.toLowerCase().includes(term) ||
          row.slug.toLowerCase().includes(term)
        );
      })
      .map((row) => this.toScopedAttributeRow(row, cityId));

    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async listCitySynonyms(
    cityId: string,
    query: ListSynonymsQuery,
  ): Promise<Paginated<ScopedSynonymRow>> {
    const rows = [...this.synonyms.values()]
      .filter((row) => !row.deletedAt)
      .filter((row) => row.cityId === null || row.cityId === cityId)
      .filter((row) => {
        if (query.kind && row.kind !== query.kind) {
          return false;
        }
        if (!query.search) {
          return true;
        }
        return row.term.toLowerCase().includes(query.search.toLowerCase());
      })
      .map((row) => this.toScopedSynonymRow(row));

    const start = (query.page - 1) * query.limit;
    const data = rows.slice(start, start + query.limit);

    return buildPaginatedResult(data, rows.length, query.page, query.limit);
  }

  async findScopedCategory(
    id: string,
    cityId: string,
  ): Promise<ScopedCategoryRow | null> {
    const row = this.categories.get(id);
    if (!row || row.deletedAt) {
      return null;
    }

    if (row.cityId !== null && row.cityId !== cityId) {
      return null;
    }

    return this.toScopedCategoryRow(row, cityId);
  }

  async findCategoryNativeCityId(
    id: string,
  ): Promise<string | null | undefined> {
    const row = this.categories.get(id);
    if (!row || row.deletedAt) {
      return undefined;
    }

    return row.cityId;
  }

  async findLocalCategoryBySlug(
    cityId: string,
    slug: string,
    excludeId?: string,
  ): Promise<ScopedCategoryRow | null> {
    const normalized = normalizeTaxonomySlug(slug);
    const row = [...this.categories.values()].find(
      (item) =>
        !item.deletedAt &&
        item.cityId === cityId &&
        item.slug.toLowerCase() === normalized &&
        item.id !== excludeId,
    );

    return row ? this.toScopedCategoryRow(row, cityId) : null;
  }

  async createLocalCategory(
    cityId: string,
    input: CategoryWriteInput,
  ): Promise<ScopedCategoryRow> {
    const slug = normalizeTaxonomySlug(input.slug);

    if (await this.findLocalCategoryBySlug(cityId, slug)) {
      throw new CityTaxonomySlugDuplicateError();
    }

    const row = this.seedCategory({
      cityId,
      parentId: input.parentId,
      slug,
      name: input.name.trim(),
      legacyEnum: input.legacyEnum ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    });

    if (this.taxonomyAdminRepository) {
      this.taxonomyAdminRepository.seedCategory({
        id: row.id,
        parentId: row.parentId,
        slug: row.slug,
        name: row.name,
        legacyEnum: row.legacyEnum,
        sortOrder: row.sortOrder,
        isActive: row.isActive,
      });
    }

    return row;
  }

  async updateLocalCategory(
    id: string,
    cityId: string,
    input: CategoryWriteInput,
  ): Promise<ScopedCategoryRow> {
    const existing = this.categories.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      throw new Error('Local category update returned no row');
    }

    existing.parentId = input.parentId;
    existing.slug = normalizeTaxonomySlug(input.slug);
    existing.name = input.name.trim();
    existing.legacyEnum = input.legacyEnum ?? null;
    existing.sortOrder = input.sortOrder ?? 0;
    existing.isActive = input.isActive ?? true;
    existing.updatedAt = new Date();

    if (this.taxonomyAdminRepository) {
      await this.taxonomyAdminRepository.updateCategory(id, {
        parentId: existing.parentId,
        slug: existing.slug,
        name: existing.name,
        legacyEnum: existing.legacyEnum,
        sortOrder: existing.sortOrder,
        isActive: existing.isActive,
      });
    }

    return this.toScopedCategoryRow(existing, cityId);
  }

  async setLocalCategoryActive(
    id: string,
    cityId: string,
    isActive: boolean,
  ): Promise<ScopedCategoryRow | null> {
    const existing = this.categories.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      return null;
    }

    existing.isActive = isActive;
    existing.updatedAt = new Date();

    return this.toScopedCategoryRow(existing, cityId);
  }

  async deleteLocalCategory(id: string, cityId: string): Promise<boolean> {
    const existing = this.categories.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      return false;
    }

    existing.deletedAt = new Date();
    existing.updatedAt = new Date();
    return true;
  }

  async setActivation(
    cityId: string,
    kind: TaxonomyTargetKind,
    targetId: string,
    isActive: boolean,
  ): Promise<void> {
    this.activations.set(`${cityId}:${kind}:${targetId}`, isActive);
  }

  async countCityDependencies(
    kind: TaxonomyTargetKind,
    targetId: string,
    cityId: string,
  ): Promise<CategoryDependencies> {
    if (kind === 'CATEGORY') {
      const children = [...this.categories.values()].filter(
        (row) =>
          !row.deletedAt &&
          row.parentId === targetId &&
          row.isActive &&
          this.isEffectiveCategory(row, cityId),
      ).length;

      const establishments =
        this.countEstablishmentsCallback?.(targetId, cityId) ?? 0;

      return { children, establishments };
    }

    const children = this.categoryAttributes.get(targetId)?.size ?? 0;

    return { children, establishments: 0 };
  }

  private isEffectiveAttribute(
    row: {
      cityId: string | null;
      isActive: boolean;
      deletedAt: Date | null;
      id: string;
    },
    cityId: string,
  ): boolean {
    if (row.deletedAt || !row.isActive) {
      return false;
    }

    if (row.cityId === cityId) {
      return true;
    }

    if (row.cityId !== null) {
      return false;
    }

    return this.isActiveInCity(row.id, 'ATTRIBUTE', cityId);
  }

  private isEffectiveCategory(row: CategoryRecord, cityId: string): boolean {
    if (row.deletedAt || !row.isActive) {
      return false;
    }

    if (row.cityId === cityId) {
      return true;
    }

    if (row.cityId !== null) {
      return false;
    }

    return this.isActiveInCity(row.id, 'CATEGORY', cityId);
  }

  private isActiveInCity(
    targetId: string,
    kind: TaxonomyTargetKind,
    cityId: string,
  ): boolean {
    return this.activations.get(`${cityId}:${kind}:${targetId}`) ?? true;
  }

  private matchesCategoryQuery(
    row: CategoryRecord,
    query: ListCategoriesQuery,
    cityId: string,
  ): boolean {
    const scoped = this.toScopedCategoryRow(row, cityId);

    if (query.isActive !== undefined && scoped.activeInCity !== query.isActive) {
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

    if (query.level === 'root' && row.parentId) {
      return false;
    }

    if (query.level === 'child' && !row.parentId) {
      return false;
    }

    return true;
  }

  private toScopedCategoryRow(
    row: CategoryRecord,
    cityId: string,
  ): ScopedCategoryRow {
    const scope: TaxonomyScope = row.cityId === null ? 'GLOBAL' : 'LOCAL';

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
      scope,
      cityId: row.cityId,
      activeInCity:
        scope === 'LOCAL'
          ? row.isActive
          : this.isActiveInCity(row.id, 'CATEGORY', cityId),
    };
  }

  private toScopedAttributeRow(
    row: {
      id: string;
      cityId: string | null;
      slug: string;
      name: string;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    cityId: string,
  ): ScopedAttributeRow {
    const scope: TaxonomyScope = row.cityId === null ? 'GLOBAL' : 'LOCAL';

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      isActive: row.isActive,
      linkedCategoryCount: this.categoryAttributes.get(row.id)?.size ?? 0,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      scope,
      cityId: row.cityId,
      activeInCity:
        scope === 'LOCAL'
          ? row.isActive
          : this.isActiveInCity(row.id, 'ATTRIBUTE', cityId),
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
  }): ScopedSynonymRow {
    return {
      id: row.id,
      kind: row.kind,
      targetId: row.targetId,
      targetName: row.targetName,
      term: row.term,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      scope: row.cityId === null ? 'GLOBAL' : 'LOCAL',
      cityId: row.cityId,
    };
  }

  async findScopedAttribute(
    id: string,
    cityId: string,
  ): Promise<ScopedAttributeRow | null> {
    const row = this.attributes.get(id);
    if (!row || row.deletedAt) {
      return null;
    }

    if (row.cityId !== null && row.cityId !== cityId) {
      return null;
    }

    return this.toScopedAttributeRow(row, cityId);
  }

  async findLocalAttributeBySlug(
    cityId: string,
    slug: string,
    excludeId?: string,
  ): Promise<ScopedAttributeRow | null> {
    const normalized = normalizeTaxonomySlug(slug);
    const row = [...this.attributes.values()].find(
      (item) =>
        !item.deletedAt &&
        item.cityId === cityId &&
        item.slug.toLowerCase() === normalized &&
        item.id !== excludeId,
    );

    return row ? this.toScopedAttributeRow(row, cityId) : null;
  }

  async createLocalAttribute(
    cityId: string,
    input: AttributeWriteInput,
  ): Promise<ScopedAttributeRow> {
    const slug = normalizeTaxonomySlug(input.slug);

    if (await this.findLocalAttributeBySlug(cityId, slug)) {
      throw new CityTaxonomySlugDuplicateError();
    }

    return this.seedLocalAttribute(cityId, {
      slug,
      name: input.name.trim(),
      isActive: input.isActive ?? true,
    });
  }

  async updateLocalAttribute(
    id: string,
    cityId: string,
    input: AttributeWriteInput,
  ): Promise<ScopedAttributeRow> {
    const existing = this.attributes.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      throw new Error('Local attribute update returned no row');
    }

    existing.slug = input.slug;
    existing.name = input.name;
    existing.isActive = input.isActive ?? true;
    existing.updatedAt = new Date();

    return this.toScopedAttributeRow(existing, cityId);
  }

  async setLocalAttributeActive(
    id: string,
    cityId: string,
    isActive: boolean,
  ): Promise<ScopedAttributeRow | null> {
    const existing = this.attributes.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      return null;
    }

    existing.isActive = isActive;
    existing.updatedAt = new Date();

    return this.toScopedAttributeRow(existing, cityId);
  }

  async deleteLocalAttribute(id: string, cityId: string): Promise<boolean> {
    const existing = this.attributes.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      return false;
    }

    existing.deletedAt = new Date();
    existing.updatedAt = new Date();
    this.categoryAttributes.delete(id);
    return true;
  }

  async setLocalAttributeCategories(
    attributeId: string,
    _cityId: string,
    categoryIds: string[],
  ): Promise<void> {
    this.categoryAttributes.set(attributeId, new Set(categoryIds));
  }

  async createLocalSynonym(
    cityId: string,
    input: SynonymWriteInput,
  ): Promise<ScopedSynonymRow> {
    const term = input.term.trim();
    const duplicate = [...this.synonyms.values()].find(
      (item) =>
        !item.deletedAt &&
        item.cityId === cityId &&
        item.kind === input.kind &&
        item.targetId === input.targetId &&
        item.term.toLowerCase() === term.toLowerCase(),
    );
    if (duplicate) {
      throw new CityTaxonomySynonymDuplicateError();
    }

    const category = this.categories.get(input.targetId);
    const attribute = this.attributes.get(input.targetId);
    const targetName = category?.name ?? attribute?.name ?? 'target';

    const id = randomUUID();
    const now = new Date();
    const row = {
      id,
      kind: input.kind,
      targetId: input.targetId,
      targetName,
      term,
      cityId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.synonyms.set(id, row);
    return this.toScopedSynonymRow(row);
  }

  async deleteLocalSynonym(id: string, cityId: string): Promise<boolean> {
    const existing = this.synonyms.get(id);
    if (!existing || existing.deletedAt || existing.cityId !== cityId) {
      return false;
    }

    existing.deletedAt = new Date();
    existing.updatedAt = new Date();
    return true;
  }
}
