import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { CategoryRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ToggleTaxonomyCategoryStatusInput = {
  id: string;
  isActive: boolean;
};

export type ToggleTaxonomyCategoryStatusOutput =
  | { success: true; category: CategoryRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON };

@Injectable()
export class ToggleTaxonomyCategoryStatusUseCase extends AbstractUseCase<
  ToggleTaxonomyCategoryStatusInput,
  ToggleTaxonomyCategoryStatusOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  async execute(
    input: ToggleTaxonomyCategoryStatusInput,
  ): Promise<ToggleTaxonomyCategoryStatusOutput> {
    const category = await this.taxonomyAdminRepository.setCategoryActive(
      input.id,
      input.isActive,
    );

    if (!category) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    return { success: true, category, staleCount: 0 };
  }
}
