import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { DISCOVERY_TAXONOMY_NOT_FOUND_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type DeleteTaxonomySynonymInput = {
  id: string;
};

export type DeleteTaxonomySynonymOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON };

@Injectable()
export class DeleteTaxonomySynonymUseCase extends AbstractUseCase<
  DeleteTaxonomySynonymInput,
  DeleteTaxonomySynonymOutput
> {
  constructor(
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: DeleteTaxonomySynonymInput,
  ): Promise<DeleteTaxonomySynonymOutput> {
    const pageScan = await this.taxonomyAdminRepository.findSynonymById(input.id);
    if (!pageScan) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const deleted = await this.taxonomyAdminRepository.deleteSynonym(input.id);
    if (!deleted) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const staleCount =
      await this.taxonomyInvalidationService.invalidateSynonymTarget(
        pageScan.kind,
        pageScan.targetId,
      );

    return { success: true, staleCount };
  }
}
