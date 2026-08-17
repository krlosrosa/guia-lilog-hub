import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentAttributes, establishmentSemanticProfiles } from '~/core/database/schema/establishment-semantic.schema';
import {
  enrichmentOutputSchema,
  type EnrichmentOutput,
} from '~/modules/discovery/application/enrichment-output.schema';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';


export type EnrichEstablishmentProfileInput = {
  establishmentId: string;
};

export type EnrichEstablishmentProfileOutput = {
  enriched: boolean;
  skippedOwnerProfile: boolean;
  sourceHash: string;
  profile?: EnrichmentOutput;
};

@Injectable()
export class EnrichEstablishmentProfileUseCase extends AbstractUseCase<
  EnrichEstablishmentProfileInput,
  EnrichEstablishmentProfileOutput
> {
  constructor(
    private readonly taxonomyRepository: TaxonomyRepository,
    private readonly semanticIndexRepository: SemanticIndexRepository,
    private readonly semanticTextService: SemanticTextService,
    private readonly aiTextProvider: AiTextProviderPort,
    private readonly drizzleService: DrizzleService,
  ) {
    super();
  }

  async execute(
    input: EnrichEstablishmentProfileInput,
  ): Promise<EnrichEstablishmentProfileOutput> {
    const source = await this.taxonomyRepository.findEstablishmentSemanticSource(
      input.establishmentId,
    );

    if (!source) {
      return {
        enriched: false,
        skippedOwnerProfile: false,
        sourceHash: '',
      };
    }

    const sourceHash = this.semanticTextService.computeSourceHash({
      name: source.name,
      description: source.description,
      categorySlug: source.category.categorySlug,
      subcategorySlug: source.category.subcategorySlug,
      categoryName: source.category.categoryName,
      subcategoryName: source.category.subcategoryName,
    });

    const existingState = await this.semanticIndexRepository.findIndexState(
      input.establishmentId,
    );

    if (
      existingState?.sourceHash === sourceHash &&
      existingState.status !== 'FAILED'
    ) {
      return {
        enriched: false,
        skippedOwnerProfile: false,
        sourceHash,
      };
    }

    const existingProfile = await this.drizzleService.db
      .select({
        source: establishmentSemanticProfiles.source,
      })
      .from(establishmentSemanticProfiles)
      .where(
        eq(
          establishmentSemanticProfiles.establishmentId,
          input.establishmentId,
        ),
      )
      .limit(1);

    if (existingProfile[0]?.source === 'OWNER') {
      return {
        enriched: false,
        skippedOwnerProfile: true,
        sourceHash,
      };
    }

    const poorInput =
      !source.description?.trim() &&
      !source.category.categoryName &&
      source.name.trim().length <= 3;

    let profile: EnrichmentOutput;

    try {
      profile = await this.aiTextProvider.generate({
        systemPrompt:
          'Extraia serviços, especialidades, palavras-chave e atributos do estabelecimento em português do Brasil. Responda apenas com JSON válido.',
        briefing: [
          {
            slot: 'name',
            question: 'Nome do estabelecimento',
            value: source.name,
          },
          {
            slot: 'description',
            question: 'Descrição',
            value: source.description ?? '',
          },
          {
            slot: 'category',
            question: 'Categoria',
            value: source.category.categoryName ?? '',
          },
          {
            slot: 'subcategory',
            question: 'Subcategoria',
            value: source.category.subcategoryName ?? '',
          },
        ],
        directInstruction:
          'Retorne services, specialties, keywords, attributeSlugs, suggestedCategorySlug e confidence.',
        outputSchema: enrichmentOutputSchema,
      });
    } catch (error) {
      const reason =
        error instanceof AiProviderError
          ? error.message
          : 'Failed to enrich establishment profile';
      await this.semanticIndexRepository.markFailed(
        input.establishmentId,
        reason,
      );
      throw error;
    }

    if (poorInput) {
      profile = {
        ...profile,
        confidence: 'LOW',
      };
    }

    const suggestedCategoryId = profile.suggestedCategorySlug
      ? await this.taxonomyRepository.findCategoryIdBySlug(
          profile.suggestedCategorySlug,
        )
      : null;

    await this.semanticIndexRepository.upsertProfile({
      establishmentId: input.establishmentId,
      sourceHash,
      services: profile.services,
      specialties: profile.specialties,
      keywords: profile.keywords,
      suggestedCategoryId,
      confidence: profile.confidence,
      source: 'AI',
      model: 'openai-text',
      generatedAt: new Date(),
    });

    await this.syncAiAttributes(input.establishmentId, profile.attributeSlugs);

    return {
      enriched: true,
      skippedOwnerProfile: false,
      sourceHash,
      profile,
    };
  }

  private async syncAiAttributes(
    establishmentId: string,
    attributeSlugs: string[],
  ): Promise<void> {
    if (attributeSlugs.length === 0) {
      return;
    }

    const attributeIds = await this.taxonomyRepository.findAttributeIdsBySlugs(
      attributeSlugs,
    );

    for (const attributeId of attributeIds.values()) {
      await this.drizzleService.db
        .insert(establishmentAttributes)
        .values({
          establishmentId,
          attributeId,
          source: 'AI',
        })
        .onConflictDoNothing();
    }
  }
}
