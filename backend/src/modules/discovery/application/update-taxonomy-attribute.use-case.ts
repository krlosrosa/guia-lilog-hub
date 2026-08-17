import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import {
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { AttributeRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type UpdateTaxonomyAttributeInput = {
  id: string;
  slug: string;
  name: string;
  isActive?: boolean;
};

export type UpdateTaxonomyAttributeOutput =
  | { success: true; attribute: AttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };

@Injectable()
export class UpdateTaxonomyAttributeUseCase extends AbstractUseCase<
  UpdateTaxonomyAttributeInput,
  UpdateTaxonomyAttributeOutput
> {
  constructor(
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: UpdateTaxonomyAttributeInput,
  ): Promise<UpdateTaxonomyAttributeOutput> {
    const existing = await this.taxonomyAdminRepository.findAttributeById(
      input.id,
    );
    if (!existing) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const slug = normalizeTaxonomySlug(input.slug);
    const duplicate =
      await this.taxonomyAdminRepository.findAttributeBySlug(slug);
    if (duplicate && duplicate.id !== existing.id) {
      return { success: false, reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };
    }

    const attribute = await this.taxonomyAdminRepository.updateAttribute(
      existing.id,
      {
        slug,
        name: input.name.trim(),
        isActive: input.isActive ?? existing.isActive,
      },
    );

    const semanticFieldsChanged =
      existing.name !== attribute.name || existing.slug !== attribute.slug;

    const staleCount = semanticFieldsChanged
      ? await this.taxonomyInvalidationService.invalidateAttribute(existing.id)
      : 0;

    return { success: true, attribute, staleCount };
  }
}
