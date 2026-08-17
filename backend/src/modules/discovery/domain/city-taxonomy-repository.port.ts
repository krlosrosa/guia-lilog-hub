import type { PaginatedResult } from '~/common/pagination/pagination';
import {
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import type {
  AttributeRow,
  AttributeWriteInput,
  CategoryDependencies,
  CategoryRow,
  CategoryWriteInput,
  ListAttributesQuery,
  ListCategoriesQuery,
  ListSynonymsQuery,
  SynonymRow,
  SynonymWriteInput,
} from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type TaxonomyScope = 'GLOBAL' | 'LOCAL';

export type TaxonomyTargetKind = 'CATEGORY' | 'ATTRIBUTE';

export type ScopedCategoryRow = CategoryRow & {
  scope: TaxonomyScope;
  cityId: string | null;
  activeInCity: boolean;
};

export type ScopedAttributeRow = AttributeRow & {
  scope: TaxonomyScope;
  cityId: string | null;
  activeInCity: boolean;
};

export type ScopedSynonymRow = SynonymRow & {
  scope: TaxonomyScope;
  cityId: string | null;
};

export type EffectiveCategoryTreeRow = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  scope: TaxonomyScope;
};

export type EffectiveAttributeForCategoryRow = {
  id: string;
  name: string;
  slug: string;
  scope: TaxonomyScope;
  categoryIds: string[];
};

export type Paginated<T> = PaginatedResult<T>;

export class CityTaxonomySlugDuplicateError extends Error {
  readonly reason = DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON;

  constructor() {
    super(DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON);
  }
}

export class CityTaxonomySynonymDuplicateError extends Error {
  readonly reason = DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON;

  constructor() {
    super(DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON);
  }
}

export abstract class CityTaxonomyRepository {
  abstract listEffectiveCategories(
    cityId: string,
    query: ListCategoriesQuery,
  ): Promise<Paginated<ScopedCategoryRow>>;

  abstract listEffectiveAttributes(
    cityId: string,
    query: ListAttributesQuery,
  ): Promise<Paginated<ScopedAttributeRow>>;

  abstract listEffectiveCategoryTree(
    cityId: string,
  ): Promise<EffectiveCategoryTreeRow[]>;

  abstract listEffectiveAttributesForCategories(
    cityId: string,
    categoryIds: string[],
  ): Promise<EffectiveAttributeForCategoryRow[]>;

  abstract listCitySynonyms(
    cityId: string,
    query: ListSynonymsQuery,
  ): Promise<Paginated<ScopedSynonymRow>>;

  abstract findScopedCategory(
    id: string,
    cityId: string,
  ): Promise<ScopedCategoryRow | null>;

  abstract findCategoryNativeCityId(
    id: string,
  ): Promise<string | null | undefined>;

  abstract findScopedAttribute(
    id: string,
    cityId: string,
  ): Promise<ScopedAttributeRow | null>;

  abstract findLocalCategoryBySlug(
    cityId: string,
    slug: string,
    excludeId?: string,
  ): Promise<ScopedCategoryRow | null>;

  abstract findLocalAttributeBySlug(
    cityId: string,
    slug: string,
    excludeId?: string,
  ): Promise<ScopedAttributeRow | null>;

  abstract createLocalCategory(
    cityId: string,
    input: CategoryWriteInput,
  ): Promise<ScopedCategoryRow>;

  abstract updateLocalCategory(
    id: string,
    cityId: string,
    input: CategoryWriteInput,
  ): Promise<ScopedCategoryRow>;

  abstract setLocalCategoryActive(
    id: string,
    cityId: string,
    isActive: boolean,
  ): Promise<ScopedCategoryRow | null>;

  abstract deleteLocalCategory(id: string, cityId: string): Promise<boolean>;

  abstract createLocalAttribute(
    cityId: string,
    input: AttributeWriteInput,
  ): Promise<ScopedAttributeRow>;

  abstract updateLocalAttribute(
    id: string,
    cityId: string,
    input: AttributeWriteInput,
  ): Promise<ScopedAttributeRow>;

  abstract setLocalAttributeActive(
    id: string,
    cityId: string,
    isActive: boolean,
  ): Promise<ScopedAttributeRow | null>;

  abstract deleteLocalAttribute(id: string, cityId: string): Promise<boolean>;

  abstract setLocalAttributeCategories(
    attributeId: string,
    cityId: string,
    categoryIds: string[],
  ): Promise<void>;

  abstract createLocalSynonym(
    cityId: string,
    input: SynonymWriteInput,
  ): Promise<ScopedSynonymRow>;

  abstract deleteLocalSynonym(id: string, cityId: string): Promise<boolean>;

  abstract setActivation(
    cityId: string,
    kind: TaxonomyTargetKind,
    targetId: string,
    isActive: boolean,
  ): Promise<void>;

  abstract countCityDependencies(
    kind: TaxonomyTargetKind,
    targetId: string,
    cityId: string,
  ): Promise<CategoryDependencies>;
}
