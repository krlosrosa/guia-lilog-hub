import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentSemanticProfiles } from '~/core/database/schema/establishment-semantic.schema';
import { EnrichEstablishmentProfileUseCase } from '~/modules/discovery/application/enrich-establishment-profile.use-case';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';


export type IndexEstablishmentInput = {
  establishmentId: string;
};

export type IndexEstablishmentOutput = {
  indexed: boolean;
  skipped: boolean;
  reason?: string;
};

@Injectable()
export class IndexEstablishmentUseCase extends AbstractUseCase<
  IndexEstablishmentInput,
  IndexEstablishmentOutput
> {
  constructor(
    private readonly enrichEstablishmentProfileUseCase: EnrichEstablishmentProfileUseCase,
    private readonly taxonomyRepository: TaxonomyRepository,
    private readonly semanticIndexRepository: SemanticIndexRepository,
    private readonly semanticTextService: SemanticTextService,
    private readonly aiEmbeddingProvider: AiEmbeddingProviderPort,
    private readonly drizzleService: DrizzleService,
  ) {
    super();
  }

  async execute(
    input: IndexEstablishmentInput,
  ): Promise<IndexEstablishmentOutput> {
    try {
      const enrichResult = await this.enrichEstablishmentProfileUseCase.execute(
        input,
      );

      if (enrichResult.skippedOwnerProfile) {
        return { indexed: false, skipped: true, reason: 'OWNER_PROFILE' };
      }

      const source = await this.taxonomyRepository.findEstablishmentSemanticSource(
        input.establishmentId,
      );

      if (!source) {
        return { indexed: false, skipped: true, reason: 'NOT_FOUND' };
      }

      const [profile] = await this.drizzleService.db
        .select({
          services: establishmentSemanticProfiles.services,
          specialties: establishmentSemanticProfiles.specialties,
          keywords: establishmentSemanticProfiles.keywords,
        })
        .from(establishmentSemanticProfiles)
        .where(
          eq(
            establishmentSemanticProfiles.establishmentId,
            input.establishmentId,
          ),
        )
        .limit(1);

      const categoryIds = [
        ...new Set(
          [source.category.categoryId, source.category.subcategoryId].filter(
            (value): value is string => Boolean(value),
          ),
        ),
      ];
      const taxonomySynonyms =
        await this.taxonomyRepository.findSynonymsForCategoryIds(
          categoryIds,
          source.cityId,
        );

      const canonicalText = this.semanticTextService.buildCanonicalText({
        name: source.name,
        categoryName: source.category.categoryName,
        subcategoryName: source.category.subcategoryName,
        services: (profile?.services as string[] | undefined) ?? [],
        specialties: (profile?.specialties as string[] | undefined) ?? [],
        attributeNames: source.attributeNames,
        synonyms: [
          ...taxonomySynonyms,
          ...(((profile?.keywords as string[] | undefined) ?? [])),
        ],
        neighborhood: source.neighborhood,
        cityName: source.cityName,
      });

      const contentHash = this.semanticTextService.computeContentHash(
        canonicalText,
      );

      const indexState = await this.semanticIndexRepository.findIndexState(
        input.establishmentId,
      );

      if (
        indexState?.contentHash === contentHash &&
        indexState.status === 'INDEXED' &&
        !enrichResult.enriched
      ) {
        return { indexed: false, skipped: true, reason: 'UNCHANGED' };
      }

      const [embedded] = await this.aiEmbeddingProvider.embed([canonicalText]);

      await this.semanticIndexRepository.upsertEmbedding({
        establishmentId: input.establishmentId,
        contentHash,
        embedding: embedded.vector,
        model: this.aiEmbeddingProvider.model,
        dimensions: this.aiEmbeddingProvider.dimensions,
      });

      return { indexed: true, skipped: false };
    } catch (error) {
      const reason =
        error instanceof AiProviderError
          ? error.message
          : 'Failed to index establishment';

      await this.semanticIndexRepository.markFailed(
        input.establishmentId,
        reason,
      );

      return { indexed: false, skipped: false, reason };
    }
  }
}
