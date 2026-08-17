import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { DISCOVERY_NO_RELEVANT_RESULTS_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { SearchRankingService } from '~/modules/discovery/domain/search-ranking.service';
import type { RankedSearchItem } from '~/modules/discovery/domain/search-ranking.service';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';

export type SearchEstablishmentsInput = {
  cityId: string;
  query: string;
  limit?: number;
  filters?: {
    openNow?: boolean;
    minRating?: number;
    attributeSlugs?: string[];
    origin?: { lat: number; lng: number; radiusMeters: number };
  };
};

export type SearchEstablishmentsOutput =
  | {
      success: true;
      items: RankedSearchItem[];
    }
  | {
      success: true;
      items: [];
      reason: typeof DISCOVERY_NO_RELEVANT_RESULTS_REASON;
    };

@Injectable()
export class SearchEstablishmentsUseCase extends AbstractUseCase<
  SearchEstablishmentsInput,
  SearchEstablishmentsOutput
> {
  private readonly rankingService = new SearchRankingService();

  constructor(
    private readonly semanticIndexRepository: SemanticIndexRepository,
    private readonly aiEmbeddingProvider: AiEmbeddingProviderPort,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async execute(
    input: SearchEstablishmentsInput,
  ): Promise<SearchEstablishmentsOutput> {
    const candidateLimit = Math.min(
      this.configService.get<number>('SEMANTIC_SEARCH_CANDIDATE_LIMIT', 50),
      200,
    );
    const minSimilarity = this.configService.get<number>(
      'SEMANTIC_SEARCH_MIN_SIMILARITY',
      0.35,
    );
    const applyBillingVitrineGate = this.configService.get<boolean>(
      'BILLING_VITRINE_GATE_ENABLED',
      false,
    );
    const weights = {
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
    };

    const [queryEmbedding] = await this.aiEmbeddingProvider.embed([
      input.query.trim(),
    ]);

    const candidates = await this.semanticIndexRepository.searchCandidates({
      cityId: input.cityId,
      queryVector: queryEmbedding.vector,
      candidateLimit,
      applyBillingVitrineGate,
      filters: input.filters ?? {},
    });

    const ranked = this.rankingService.rankCandidates({
      candidates,
      minSimilarity,
      weights,
      referenceDate: new Date(),
      origin: input.filters?.origin,
      openNowFilter: input.filters?.openNow,
    });

    const limit = Math.min(input.limit ?? 10, 50);
    const items = ranked.slice(0, limit);

    if (items.length === 0) {
      return {
        success: true,
        items: [],
        reason: DISCOVERY_NO_RELEVANT_RESULTS_REASON,
      };
    }

    return {
      success: true,
      items,
    };
  }
}
