import type { DiscoverySearchResultDto } from '~/modules/discovery/application/facades/discovery-search.facade';

export type RankedEstablishment = {
  id: string;
  name: string;
  slug: string;
  neighborhood: string | null;
  similarity: number;
  score: number;
  signals: {
    similarity: number;
    rating: number;
    proximity: number;
    openNow: number;
    completeness: number;
  };
};

export type AssistantSearchResult = {
  candidates: RankedEstablishment[];
  hasMore: boolean;
  debug: DiscoverySearchResultDto['params'] & { candidatesEvaluated: number };
};

export abstract class EstablishmentSearchPort {
  abstract search(input: {
    cityId: string;
    query: string;
    excludeIds: string[];
    limit: number;
  }): Promise<AssistantSearchResult>;
}
