import type {
  AttributeDto,
  CategoryDto,
  CategoryMutationInput,
  CategoryMutationResult,
  Paginated,
  SynonymDto,
  SynonymKind,
} from '~/features/taxonomy/taxonomy.types';

export type TaxonomyScope = 'GLOBAL' | 'LOCAL';

export const CITY_SCOPE_FORBIDDEN_REASON =
  'DISCOVERY_CITY_SCOPE_FORBIDDEN' as const;
export const TAXONOMY_GLOBAL_READONLY_REASON =
  'DISCOVERY_TAXONOMY_GLOBAL_READONLY' as const;
export const TAXONOMY_CROSS_CITY_REASON =
  'DISCOVERY_TAXONOMY_CROSS_CITY' as const;
export const TAXONOMY_LINK_SCOPE_REASON =
  'DISCOVERY_TAXONOMY_LINK_SCOPE' as const;

export type CityTaxonomyReasonCode =
  | typeof CITY_SCOPE_FORBIDDEN_REASON
  | typeof TAXONOMY_GLOBAL_READONLY_REASON
  | typeof TAXONOMY_CROSS_CITY_REASON
  | typeof TAXONOMY_LINK_SCOPE_REASON;

export type ScopedCategoryDto = CategoryDto & {
  scope: TaxonomyScope;
  cityId: string | null;
  activeInCity: boolean;
};

export type ScopedAttributeDto = AttributeDto & {
  scope: TaxonomyScope;
  cityId: string | null;
  activeInCity: boolean;
};

export type ScopedSynonymDto = SynonymDto & {
  scope: TaxonomyScope;
  cityId: string | null;
};

export type CityTaxonomyOverviewMetrics = {
  categories: {
    total: number;
    global: number;
    local: number;
    rootCount: number;
    subcategoryCount: number;
  };
  attributes: {
    total: number;
    global: number;
    local: number;
  };
  synonyms: {
    total: number;
    global: number;
    local: number;
  };
};

export type ListCityCategoriesParams = {
  cityId: string;
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  level?: 'root' | 'child';
};

export type ListCityAttributesParams = {
  cityId: string;
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
};

export type ListCitySynonymsParams = {
  cityId: string;
  page?: number;
  limit?: number;
  search?: string;
  kind?: SynonymKind;
};

export type CityCategoryMutationInput = CategoryMutationInput & {
  cityId: string;
};

export type CityCategoryMutationResult = {
  category: ScopedCategoryDto;
  staleCount: number;
};

export type CityAttributeMutationInput = {
  cityId: string;
  slug: string;
  name: string;
};

export type CityAttributeMutationResult = {
  attribute: ScopedAttributeDto;
  staleCount: number;
};

export type CitySynonymMutationInput = {
  cityId: string;
  kind: SynonymKind;
  targetId: string;
  term: string;
};

export type CitySynonymMutationResult = {
  synonym: ScopedSynonymDto;
  staleCount: number;
};

export type CityScopedPaginated<T> = Paginated<T>;

export const CITY_SEARCH_PARAM = 'cidade' as const;
