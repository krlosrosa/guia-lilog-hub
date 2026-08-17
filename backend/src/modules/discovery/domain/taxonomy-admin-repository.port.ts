import type { PaginatedResult } from '~/common/pagination/pagination';

export type CategoryRow = {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
  legacyEnum: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type AttributeRow = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  linkedCategoryCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type SynonymRow = {
  id: string;
  kind: 'CATEGORY' | 'ATTRIBUTE';
  targetId: string;
  targetName: string;
  term: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ListCategoriesQuery = {
  page: number;
  limit: number;
  search?: string;
  isActive?: boolean;
  level?: 'root' | 'child';
};

export type ListAttributesQuery = {
  page: number;
  limit: number;
  search?: string;
  isActive?: boolean;
};

export type ListSynonymsQuery = {
  page: number;
  limit: number;
  search?: string;
  kind?: 'CATEGORY' | 'ATTRIBUTE';
};

export type CategoryWriteInput = {
  parentId: string | null;
  slug: string;
  name: string;
  legacyEnum?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type AttributeWriteInput = {
  slug: string;
  name: string;
  isActive?: boolean;
};

export type SynonymWriteInput = {
  kind: 'CATEGORY' | 'ATTRIBUTE';
  targetId: string;
  term: string;
};

export type CategoryDependencies = {
  children: number;
  establishments: number;
};

export type Paginated<T> = PaginatedResult<T>;

export abstract class TaxonomyAdminRepository {
  abstract listCategories(
    query: ListCategoriesQuery,
  ): Promise<Paginated<CategoryRow>>;

  abstract findCategoryById(id: string): Promise<CategoryRow | null>;

  abstract findCategoryBySlug(slug: string): Promise<CategoryRow | null>;

  abstract createCategory(input: CategoryWriteInput): Promise<CategoryRow>;

  abstract updateCategory(
    id: string,
    input: CategoryWriteInput,
  ): Promise<CategoryRow>;

  abstract setCategoryActive(
    id: string,
    isActive: boolean,
  ): Promise<CategoryRow | null>;

  abstract deleteCategory(id: string): Promise<boolean>;

  abstract countCategoryDependencies(
    id: string,
  ): Promise<CategoryDependencies>;

  abstract listDescendantCategoryIds(id: string): Promise<string[]>;

  abstract listAttributes(
    query: ListAttributesQuery,
  ): Promise<Paginated<AttributeRow>>;

  abstract findAttributeById(id: string): Promise<AttributeRow | null>;

  abstract findAttributeBySlug(slug: string): Promise<AttributeRow | null>;

  abstract createAttribute(input: AttributeWriteInput): Promise<AttributeRow>;

  abstract updateAttribute(
    id: string,
    input: AttributeWriteInput,
  ): Promise<AttributeRow>;

  abstract setAttributeActive(
    id: string,
    isActive: boolean,
  ): Promise<AttributeRow | null>;

  abstract setAttributeCategories(
    attributeId: string,
    categoryIds: string[],
  ): Promise<void>;

  abstract listSynonyms(
    query: ListSynonymsQuery,
  ): Promise<Paginated<SynonymRow>>;

  abstract findSynonymById(id: string): Promise<SynonymRow | null>;

  abstract createSynonym(input: SynonymWriteInput): Promise<SynonymRow>;

  abstract deleteSynonym(id: string): Promise<boolean>;
}
