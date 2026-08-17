import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { AttributeRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ToggleTaxonomyAttributeStatusInput = {
  id: string;
  isActive: boolean;
};

export type ToggleTaxonomyAttributeStatusOutput =
  | { success: true; attribute: AttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON };

@Injectable()
export class ToggleTaxonomyAttributeStatusUseCase extends AbstractUseCase<
  ToggleTaxonomyAttributeStatusInput,
  ToggleTaxonomyAttributeStatusOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  async execute(
    input: ToggleTaxonomyAttributeStatusInput,
  ): Promise<ToggleTaxonomyAttributeStatusOutput> {
    const attribute = await this.taxonomyAdminRepository.setAttributeActive(
      input.id,
      input.isActive,
    );

    if (!attribute) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    return { success: true, attribute, staleCount: 0 };
  }
}
