import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import { DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { AttributeRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type CreateTaxonomyAttributeInput = {
  slug: string;
  name: string;
  isActive?: boolean;
};

export type CreateTaxonomyAttributeOutput =
  | { success: true; attribute: AttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };

@Injectable()
export class CreateTaxonomyAttributeUseCase extends AbstractUseCase<
  CreateTaxonomyAttributeInput,
  CreateTaxonomyAttributeOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  async execute(
    input: CreateTaxonomyAttributeInput,
  ): Promise<CreateTaxonomyAttributeOutput> {
    const slug = normalizeTaxonomySlug(input.slug);
    const duplicate =
      await this.taxonomyAdminRepository.findAttributeBySlug(slug);
    if (duplicate) {
      return { success: false, reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };
    }

    const attribute = await this.taxonomyAdminRepository.createAttribute({
      slug,
      name: input.name.trim(),
      isActive: input.isActive ?? true,
    });

    return { success: true, attribute, staleCount: 0 };
  }
}
