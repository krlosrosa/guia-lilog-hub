import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import {
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { CategoryRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type CreateTaxonomyCategoryInput = {
  parentId?: string | null;
  slug: string;
  name: string;
  legacyEnum?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type CreateTaxonomyCategoryOutput =
  | { success: true; category: CategoryRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON };

@Injectable()
export class CreateTaxonomyCategoryUseCase extends AbstractUseCase<
  CreateTaxonomyCategoryInput,
  CreateTaxonomyCategoryOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  async execute(
    input: CreateTaxonomyCategoryInput,
  ): Promise<CreateTaxonomyCategoryOutput> {
    const slug = normalizeTaxonomySlug(input.slug);
    const parentId = input.parentId ?? null;

    const duplicateSlug =
      await this.taxonomyAdminRepository.findCategoryBySlug(slug);
    if (duplicateSlug) {
      return { success: false, reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };
    }

    if (parentId) {
      const parent = await this.taxonomyAdminRepository.findCategoryById(
        parentId,
      );
      if (!parent) {
        return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
      }
    }

    const category = await this.taxonomyAdminRepository.createCategory({
      parentId,
      slug,
      name: input.name.trim(),
      legacyEnum: input.legacyEnum ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    });

    return { success: true, category, staleCount: 0 };
  }
}
