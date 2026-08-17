export const TAXONOMY_SLUG_DUPLICATE_REASON =
  'DISCOVERY_TAXONOMY_SLUG_DUPLICATE' as const;
export const TAXONOMY_CYCLE_REASON = 'DISCOVERY_TAXONOMY_CYCLE' as const;
export const TAXONOMY_HAS_DEPENDENCIES_REASON =
  'DISCOVERY_TAXONOMY_HAS_DEPENDENCIES' as const;
export const TAXONOMY_SYNONYM_DUPLICATE_REASON =
  'DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE' as const;
export const TAXONOMY_NOT_FOUND_REASON = 'DISCOVERY_TAXONOMY_NOT_FOUND' as const;
export const CURATION_NOT_FOUND_REASON = 'DISCOVERY_CURATION_NOT_FOUND' as const;

export type TaxonomyReasonCode =
  | typeof TAXONOMY_SLUG_DUPLICATE_REASON
  | typeof TAXONOMY_CYCLE_REASON
  | typeof TAXONOMY_HAS_DEPENDENCIES_REASON
  | typeof TAXONOMY_SYNONYM_DUPLICATE_REASON
  | typeof TAXONOMY_NOT_FOUND_REASON
  | typeof CURATION_NOT_FOUND_REASON;

export type PaginatedMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type Paginated<T> = {
  data: T[];
  meta: PaginatedMeta;
};

export type CategoryDto = {
  id: string;
  parentId: string | null;
  parentName?: string | null;
  slug: string;
  name: string;
  legacyEnum: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ListCategoriesParams = {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  level?: 'root' | 'child';
};

export type CategoryMutationInput = {
  parentId: string | null;
  slug: string;
  name: string;
  legacyEnum?: string | null;
  sortOrder?: number;
};

export type CategoryMutationResult = {
  category: CategoryDto;
  staleCount: number;
};

export type AttributeDto = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  linkedCategoryCount: number;
  linkedCategories?: Array<{ id: string; name: string }>;
  createdAt: string;
  updatedAt: string;
};

export type ListAttributesParams = {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
};

export type AttributeMutationInput = {
  slug: string;
  name: string;
};

export type AttributeMutationResult = {
  attribute: AttributeDto;
  staleCount: number;
};

export type SetAttributeCategoriesResult = {
  attributeId: string;
  categoryIds: string[];
  staleCount: number;
};

export type SynonymKind = 'CATEGORY' | 'ATTRIBUTE';

export type SynonymDto = {
  id: string;
  kind: SynonymKind;
  targetId: string;
  targetName: string;
  targetPath?: string | null;
  term: string;
  createdAt: string;
  updatedAt: string;
};

export type ListSynonymsParams = {
  page?: number;
  limit?: number;
  search?: string;
  kind?: SynonymKind;
};

export type SynonymMutationInput = {
  kind: SynonymKind;
  targetId: string;
  term: string;
};

export type SynonymMutationResult = {
  synonym: SynonymDto;
  staleCount: number;
};

export type SemanticProfileConfidence = 'LOW' | 'MEDIUM' | 'HIGH';
export type SemanticProfileSource = 'AI' | 'OWNER';
export type IndexStatus = 'PENDING' | 'INDEXED' | 'STALE' | 'FAILED';

export type CurationPriority =
  | 'low-confidence'
  | 'unclassified'
  | 'stale'
  | 'curated';

export type CurationListItemDto = {
  establishmentId: string;
  name: string;
  slug: string;
  cityName: string;
  cityStateCode: string;
  suggestedCategoryName: string | null;
  profileSource: SemanticProfileSource;
  confidence: SemanticProfileConfidence;
  indexStatus: IndexStatus;
};

export type ListCurationParams = {
  page?: number;
  limit?: number;
  search?: string;
  cityId?: string;
  priority?: CurationPriority;
};

export type CurationStats = {
  lowConfidence: number;
  unclassified: number;
  stale: number;
  curated: number;
};

export type CurationDetailDto = {
  establishment: {
    id: string;
    name: string;
    slug: string;
    cityName: string;
    cityStateCode: string;
  };
  aiProfile: {
    suggestedCategoryId: string | null;
    suggestedCategoryName: string | null;
    suggestedCategoryPath: string | null;
    services: string[];
    specialties: string[];
    keywords: string[];
    attributeIds: string[];
    attributeNames: string[];
    confidence: SemanticProfileConfidence;
    source: SemanticProfileSource;
    model: string | null;
    generatedAt: string | null;
  };
  humanProfile: {
    categoryId: string | null;
    services: string[];
    specialties: string[];
    attributeIds: string[];
    source: SemanticProfileSource;
  };
  indexStatus: IndexStatus;
  availableCategories: Array<{
    id: string;
    name: string;
    parentName: string | null;
  }>;
  availableAttributes: Array<{ id: string; name: string }>;
};

export type SaveCurationCorrectionInput = {
  categoryId: string;
  services: string[];
  specialties: string[];
  attributeIds: string[];
};

export type SaveCurationCorrectionResult = {
  establishmentId: string;
  staleCount: number;
};
