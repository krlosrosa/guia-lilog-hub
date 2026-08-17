import { Injectable } from '@nestjs/common';

import { DiscoverySearchFacade } from '~/modules/discovery/application/facades/discovery-search.facade';
import {
  EstablishmentSearchPort,
  type AssistantSearchResult,
} from '~/modules/guide-assistant/application/gateways/establishment-search.port';

const MAX_FETCH_LIMIT = 50;

@Injectable()
export class DiscoverySemanticSearchAdapter extends EstablishmentSearchPort {
  constructor(private readonly discoverySearchFacade: DiscoverySearchFacade) {
    super();
  }

  async search(input: {
    cityId: string;
    query: string;
    excludeIds: string[];
    limit: number;
  }): Promise<AssistantSearchResult> {
    const fetchLimit = Math.min(
      input.limit + input.excludeIds.length,
      MAX_FETCH_LIMIT,
    );

    const result = await this.discoverySearchFacade.search({
      cityId: input.cityId,
      query: input.query,
      limit: fetchLimit,
    });

    const excludeSet = new Set(input.excludeIds);
    const filtered = result.items.filter(
      (item) => !excludeSet.has(item.establishmentId),
    );
    const candidates = filtered.slice(0, input.limit);

    return {
      candidates: candidates.map((item) => ({
        id: item.establishmentId,
        name: item.name,
        slug: item.slug,
        neighborhood: item.neighborhood,
        similarity: item.similarity,
        score: item.score,
        signals: item.signals,
      })),
      hasMore: filtered.length > input.limit,
      debug: {
        ...result.params,
        candidatesEvaluated: result.items.length,
      },
    };
  }
}
