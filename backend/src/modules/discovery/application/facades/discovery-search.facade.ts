import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { SearchEstablishmentsUseCase } from '~/modules/discovery/application/search-establishments.use-case';
import { DISCOVERY_NO_RELEVANT_RESULTS_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import type { SearchRankingWeights } from '~/modules/discovery/domain/search-ranking.service';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';

export type DiscoverySearchItemDto = {
  establishmentId: string;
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

export type DiscoverySearchResultDto = {
  items: DiscoverySearchItemDto[];
  params: {
    minSimilarity: number;
    weights: SearchRankingWeights;
    candidateLimit: number;
    billingVitrineGateEnabled: boolean;
  };
  reason?: typeof DISCOVERY_NO_RELEVANT_RESULTS_REASON;
};

export type CityCategoryAvailabilityDto = {
  categoryId: string;
  name: string;
  slug: string;
  establishmentCount: number;
};

export abstract class DiscoverySearchFacade {
  abstract search(input: {
    cityId: string;
    query: string;
    limit: number;
  }): Promise<DiscoverySearchResultDto>;

  abstract listCityCategoryAvailability(
    cityId: string,
  ): Promise<CityCategoryAvailabilityDto[]>;
}

@Injectable()
export class DiscoverySearchFacadeImpl extends DiscoverySearchFacade {
  constructor(
    private readonly searchEstablishmentsUseCase: SearchEstablishmentsUseCase,
    private readonly semanticIndexRepository: SemanticIndexRepository,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async search(input: {
    cityId: string;
    query: string;
    limit: number;
  }): Promise<DiscoverySearchResultDto> {
    const params = this.readSearchParams();
    const result = await this.searchEstablishmentsUseCase.execute({
      cityId: input.cityId,
      query: input.query,
      limit: input.limit,
    });

    if (!result.success || result.items.length === 0) {
      return {
        items: [],
        params,
        ...(result.success && 'reason' in result
          ? { reason: result.reason }
          : {}),
      };
    }

    return {
      items: result.items.map((item) => ({
        establishmentId: item.establishmentId,
        name: item.name,
        slug: item.slug,
        neighborhood: item.neighborhood,
        similarity: item.similarity,
        score: item.score,
        signals: item.signals,
      })),
      params,
    };
  }

  async listCityCategoryAvailability(
    cityId: string,
  ): Promise<CityCategoryAvailabilityDto[]> {
    const applyBillingVitrineGate = this.configService.get<boolean>(
      'BILLING_VITRINE_GATE_ENABLED',
      false,
    );

    return this.semanticIndexRepository.listCategoryAvailability({
      cityId,
      applyBillingVitrineGate,
    });
  }

  private readSearchParams(): DiscoverySearchResultDto['params'] {
    return {
      minSimilarity: this.configService.get<number>(
        'SEMANTIC_SEARCH_MIN_SIMILARITY',
        0.35,
      ),
      weights: {
        similarity: this.configService.get<number>(
          'SEMANTIC_SEARCH_WEIGHT_SIMILARITY',
          0.5,
        ),
        rating: this.configService.get<number>(
          'SEMANTIC_SEARCH_WEIGHT_RATING',
          0.2,
        ),
        proximity: this.configService.get<number>(
          'SEMANTIC_SEARCH_WEIGHT_PROXIMITY',
          0.2,
        ),
        openNow: this.configService.get<number>(
          'SEMANTIC_SEARCH_WEIGHT_OPEN_NOW',
          0.1,
        ),
      },
      candidateLimit: Math.min(
        this.configService.get<number>('SEMANTIC_SEARCH_CANDIDATE_LIMIT', 50),
        200,
      ),
      billingVitrineGateEnabled: this.configService.get<boolean>(
        'BILLING_VITRINE_GATE_ENABLED',
        false,
      ),
    };
  }
}
