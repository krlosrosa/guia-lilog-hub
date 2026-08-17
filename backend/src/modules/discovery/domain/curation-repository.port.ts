import type { PaginatedResult } from '~/common/pagination/pagination';

export type CurationPriority =
  | 'low-confidence'
  | 'unclassified'
  | 'stale'
  | 'curated';

export type ListCurationQuery = {
  page: number;
  limit: number;
  search?: string;
  cityId?: string;
  priority?: CurationPriority;
};

export type CurationListRow = {
  establishmentId: string;
  name: string;
  slug: string;
  cityId: string;
  cityName: string;
  categoryId: string | null;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  profileSource: 'AI' | 'OWNER' | null;
  indexStatus: 'PENDING' | 'INDEXED' | 'STALE' | 'FAILED' | null;
};

export type CurationDetailAttribute = {
  attributeId: string;
  attributeName: string;
  attributeSlug: string;
  source: 'AI' | 'OWNER';
};

export type CurationDetail = {
  establishmentId: string;
  name: string;
  slug: string;
  cityId: string;
  cityName: string;
  categoryId: string | null;
  categoryName: string | null;
  categorySource: 'OWNER' | 'CURATION' | null;
  profile: {
    services: string[];
    specialties: string[];
    keywords: string[];
    suggestedCategoryId: string | null;
    suggestedCategoryName: string | null;
    confidence: 'LOW' | 'MEDIUM' | 'HIGH';
    source: 'AI' | 'OWNER';
    model: string | null;
    generatedAt: Date;
  } | null;
  attributes: CurationDetailAttribute[];
  indexStatus: 'PENDING' | 'INDEXED' | 'STALE' | 'FAILED' | null;
};

export type HumanCorrectionInput = {
  establishmentId: string;
  categoryId: string | null;
  services: string[];
  specialties: string[];
  attributeIds: string[];
};

export type Paginated<T> = PaginatedResult<T>;

export abstract class CurationRepository {
  abstract listForCuration(
    query: ListCurationQuery,
  ): Promise<Paginated<CurationListRow>>;

  abstract findCurationDetail(
    establishmentId: string,
  ): Promise<CurationDetail | null>;

  abstract saveHumanCorrection(input: HumanCorrectionInput): Promise<void>;

  abstract markStaleByCategoryIds(
    categoryIds: string[],
    cityId?: string,
  ): Promise<number>;

  abstract markStaleByAttributeId(
    attributeId: string,
    cityId?: string,
  ): Promise<number>;

  abstract markStaleByEstablishmentIds(ids: string[]): Promise<number>;
}
