import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import {
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { SynonymRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type CreateTaxonomySynonymInput = {
  kind: 'CATEGORY' | 'ATTRIBUTE';
  targetId: string;
  term: string;
};

export type CreateTaxonomySynonymOutput =
  | { success: true; synonym: SynonymRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | {
      success: false;
      reason: typeof DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON;
    };

@Injectable()
export class CreateTaxonomySynonymUseCase extends AbstractUseCase<
  CreateTaxonomySynonymInput,
  CreateTaxonomySynonymOutput
> {
  constructor(
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: CreateTaxonomySynonymInput,
  ): Promise<CreateTaxonomySynonymOutput> {
    const term = input.term.trim();
    const targetExists = await this.resolveTarget(
      input.kind,
      input.targetId,
    );
    if (!targetExists) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const existing = await this.taxonomyAdminRepository.listSynonyms({
      page: 1,
      limit: 100,
      kind: input.kind,
    });
    const duplicate = existing.data.find(
      (item) =>
        item.targetId === input.targetId &&
        item.term.toLowerCase() === term.toLowerCase(),
    );
    if (duplicate) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
      };
    }

    const synonym = await this.taxonomyAdminRepository.createSynonym({
      kind: input.kind,
      targetId: input.targetId,
      term,
    });

    const staleCount =
      await this.taxonomyInvalidationService.invalidateSynonymTarget(
        input.kind,
        input.targetId,
      );

    return { success: true, synonym, staleCount };
  }

  private async resolveTarget(
    kind: 'CATEGORY' | 'ATTRIBUTE',
    targetId: string,
  ): Promise<boolean> {
    if (kind === 'CATEGORY') {
      const category =
        await this.taxonomyAdminRepository.findCategoryById(targetId);
      return category !== null;
    }

    const attribute =
      await this.taxonomyAdminRepository.findAttributeById(targetId);
    return attribute !== null;
  }
}
