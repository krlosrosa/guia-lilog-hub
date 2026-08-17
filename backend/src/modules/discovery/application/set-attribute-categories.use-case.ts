import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { DISCOVERY_TAXONOMY_NOT_FOUND_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type SetAttributeCategoriesInput = {
  attributeId: string;
  categoryIds: string[];
};

export type SetAttributeCategoriesOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON };

@Injectable()
export class SetAttributeCategoriesUseCase extends AbstractUseCase<
  SetAttributeCategoriesInput,
  SetAttributeCategoriesOutput
> {
  constructor(
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: SetAttributeCategoriesInput,
  ): Promise<SetAttributeCategoriesOutput> {
    const attribute = await this.taxonomyAdminRepository.findAttributeById(
      input.attributeId,
    );
    if (!attribute) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    await this.taxonomyAdminRepository.setAttributeCategories(
      input.attributeId,
      input.categoryIds,
    );

    const staleCount = await this.taxonomyInvalidationService.invalidateAttribute(
      input.attributeId,
    );

    return { success: true, staleCount };
  }
}
