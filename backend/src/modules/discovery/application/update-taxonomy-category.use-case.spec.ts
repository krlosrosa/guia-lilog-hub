import { Test } from '@nestjs/testing';

import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { UpdateTaxonomyCategoryUseCase } from '~/modules/discovery/application/update-taxonomy-category.use-case';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import { TaxonomyHierarchyService } from '~/modules/discovery/domain/taxonomy-hierarchy.service';

describe('UpdateTaxonomyCategoryUseCase', () => {
  let useCase: UpdateTaxonomyCategoryUseCase;
  let findCategoryById: ReturnType<typeof vi.fn>;
  let findCategoryBySlug: ReturnType<typeof vi.fn>;
  let updateCategory: ReturnType<typeof vi.fn>;
  let listDescendantCategoryIds: ReturnType<typeof vi.fn>;
  let markStaleByCategoryIds: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findCategoryById = vi.fn();
    findCategoryBySlug = vi.fn();
    updateCategory = vi.fn();
    listDescendantCategoryIds = vi.fn().mockResolvedValue([]);
    markStaleByCategoryIds = vi.fn().mockResolvedValue(3);

    const moduleRef = await Test.createTestingModule({
      providers: [
        UpdateTaxonomyCategoryUseCase,
        TaxonomyHierarchyService,
        TaxonomyInvalidationService,
        {
          provide: TaxonomyAdminRepository,
          useValue: {
            findCategoryById,
            findCategoryBySlug,
            updateCategory,
            listDescendantCategoryIds,
          },
        },
        {
          provide: CurationRepository,
          useValue: {
            markStaleByCategoryIds,
            markStaleByAttributeId: vi.fn(),
            markStaleByEstablishmentIds: vi.fn(),
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(UpdateTaxonomyCategoryUseCase);
  });

  it('returns staleCount 0 when only sort order changes', async () => {
    findCategoryById.mockResolvedValue({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
      legacyEnum: null,
      sortOrder: 1,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    findCategoryBySlug.mockResolvedValue(null);
    updateCategory.mockResolvedValue({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
      legacyEnum: null,
      sortOrder: 99,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await useCase.execute({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
      sortOrder: 99,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.staleCount).toBe(0);
    }
    expect(markStaleByCategoryIds).not.toHaveBeenCalled();
  });

  it('invalidates subtree when semantic fields change', async () => {
    findCategoryById.mockResolvedValue({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
      legacyEnum: null,
      sortOrder: 1,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    findCategoryBySlug.mockResolvedValue(null);
    updateCategory.mockResolvedValue({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza Premium',
      legacyEnum: null,
      sortOrder: 1,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await useCase.execute({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza Premium',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.staleCount).toBe(3);
    }
  });

  it('rejects duplicate slug', async () => {
    findCategoryById.mockResolvedValue({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
      legacyEnum: null,
      sortOrder: 1,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    findCategoryBySlug.mockResolvedValue({
      id: 'cat-2',
      slug: 'beleza',
    });

    const result = await useCase.execute({
      id: 'cat-1',
      parentId: null,
      slug: 'beleza',
      name: 'Beleza',
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
    });
  });
});
