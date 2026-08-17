import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type DeleteTaxonomyCategoryInput = {
  id: string;
};

export type DeleteTaxonomyCategoryOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | {
      success: false;
      reason: typeof DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON;
    };

@Injectable()
export class DeleteTaxonomyCategoryUseCase extends AbstractUseCase<
  DeleteTaxonomyCategoryInput,
  DeleteTaxonomyCategoryOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  async execute(
    input: DeleteTaxonomyCategoryInput,
  ): Promise<DeleteTaxonomyCategoryOutput> {
    const existing = await this.taxonomyAdminRepository.findCategoryById(
      input.id,
    );
    if (!existing) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const dependencies =
      await this.taxonomyAdminRepository.countCategoryDependencies(input.id);
    if (dependencies.children > 0 || dependencies.establishments > 0) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
      };
    }

    await this.taxonomyAdminRepository.deleteCategory(input.id);

    return { success: true, staleCount: 0 };
  }
}
