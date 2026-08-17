import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import {
  DISCOVERY_TAXONOMY_CYCLE_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { CategoryRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import { TaxonomyHierarchyService } from '~/modules/discovery/domain/taxonomy-hierarchy.service';

export type UpdateTaxonomyCategoryInput = {
  id: string;
  parentId?: string | null;
  slug: string;
  name: string;
  legacyEnum?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type UpdateTaxonomyCategoryOutput =
  | { success: true; category: CategoryRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_CYCLE_REASON };

@Injectable()
export class UpdateTaxonomyCategoryUseCase extends AbstractUseCase<
  UpdateTaxonomyCategoryInput,
  UpdateTaxonomyCategoryOutput
> {
  constructor(
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly taxonomyHierarchyService: TaxonomyHierarchyService,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: UpdateTaxonomyCategoryInput,
  ): Promise<UpdateTaxonomyCategoryOutput> {
    const existing = await this.taxonomyAdminRepository.findCategoryById(
      input.id,
    );
    if (!existing) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const slug = normalizeTaxonomySlug(input.slug);
    const parentId = input.parentId ?? null;
    const sortOrder = input.sortOrder ?? existing.sortOrder;
    const isActive = input.isActive ?? existing.isActive;

    const duplicateSlug =
      await this.taxonomyAdminRepository.findCategoryBySlug(slug);
    if (duplicateSlug && duplicateSlug.id !== existing.id) {
      return { success: false, reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };
    }

    if (parentId) {
      const parent = await this.taxonomyAdminRepository.findCategoryById(
        parentId,
      );
      if (!parent) {
        return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
      }

      const descendants =
        await this.taxonomyAdminRepository.listDescendantCategoryIds(
          existing.id,
        );
      if (
        this.taxonomyHierarchyService.wouldCreateCycle(
          existing.id,
          parentId,
          descendants,
        )
      ) {
        return { success: false, reason: DISCOVERY_TAXONOMY_CYCLE_REASON };
      }
    }

    const category = await this.taxonomyAdminRepository.updateCategory(
      existing.id,
      {
        parentId,
        slug,
        name: input.name.trim(),
        legacyEnum: input.legacyEnum ?? null,
        sortOrder,
        isActive,
      },
    );

    const semanticFieldsChanged =
      existing.name !== category.name ||
      existing.slug !== category.slug ||
      existing.parentId !== category.parentId;

    const staleCount = semanticFieldsChanged
      ? await this.taxonomyInvalidationService.invalidateCategorySubtree(
          existing.id,
        )
      : 0;

    return { success: true, category, staleCount };
  }
}
