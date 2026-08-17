import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import type { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import type { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

describe('TaxonomyInvalidationService', () => {
  let service: TaxonomyInvalidationService;
  let taxonomyAdminRepository: {
    listDescendantCategoryIds: ReturnType<typeof vi.fn>;
  };
  let curationRepository: {
    markStaleByCategoryIds: ReturnType<typeof vi.fn>;
    markStaleByAttributeId: ReturnType<typeof vi.fn>;
    markStaleByEstablishmentIds: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    taxonomyAdminRepository = {
      listDescendantCategoryIds: vi.fn(),
    };
    curationRepository = {
      markStaleByCategoryIds: vi.fn(),
      markStaleByAttributeId: vi.fn(),
      markStaleByEstablishmentIds: vi.fn(),
    };

    service = new TaxonomyInvalidationService(
      taxonomyAdminRepository as unknown as TaxonomyAdminRepository,
      curationRepository as unknown as CurationRepository,
    );
  });

  it('invalidates a category subtree including descendants', async () => {
    taxonomyAdminRepository.listDescendantCategoryIds.mockResolvedValue([
      'child-id',
      'grandchild-id',
    ]);
    curationRepository.markStaleByCategoryIds.mockResolvedValue(5);

    const staleCount = await service.invalidateCategorySubtree('root-id');

    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledWith([
      'root-id',
      'child-id',
      'grandchild-id',
    ]);
    expect(staleCount).toBe(5);
  });

  it('invalidates establishments linked to an attribute', async () => {
    curationRepository.markStaleByAttributeId.mockResolvedValue(3);

    const staleCount = await service.invalidateAttribute('attr-id');

    expect(curationRepository.markStaleByAttributeId).toHaveBeenCalledWith(
      'attr-id',
    );
    expect(staleCount).toBe(3);
  });

  it('invalidates category subtree for category synonyms', async () => {
    taxonomyAdminRepository.listDescendantCategoryIds.mockResolvedValue([]);
    curationRepository.markStaleByCategoryIds.mockResolvedValue(2);

    await service.invalidateSynonymTarget('CATEGORY', 'cat-id');

    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledWith([
      'cat-id',
    ]);
  });

  it('invalidates attribute establishments for attribute synonyms', async () => {
    curationRepository.markStaleByAttributeId.mockResolvedValue(1);

    await service.invalidateSynonymTarget('ATTRIBUTE', 'attr-id');

    expect(curationRepository.markStaleByAttributeId).toHaveBeenCalledWith(
      'attr-id',
    );
  });

  it('returns zero when no establishment ids are provided', async () => {
    const staleCount = await service.invalidateEstablishments([]);

    expect(staleCount).toBe(0);
    expect(
      curationRepository.markStaleByEstablishmentIds,
    ).not.toHaveBeenCalled();
  });

  it('scopes category invalidation to the provided city', async () => {
    taxonomyAdminRepository.listDescendantCategoryIds.mockResolvedValue([
      'child-id',
    ]);
    curationRepository.markStaleByCategoryIds.mockResolvedValue(2);

    const staleCount = await service.invalidateCategorySubtree(
      'root-id',
      'city-a',
    );

    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledWith(
      ['root-id', 'child-id'],
      'city-a',
    );
    expect(staleCount).toBe(2);
  });

  it('does not pass cityId when invalidating globally', async () => {
    taxonomyAdminRepository.listDescendantCategoryIds.mockResolvedValue([]);
    curationRepository.markStaleByCategoryIds.mockResolvedValue(1);

    await service.invalidateCategorySubtree('cat-id');

    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledWith([
      'cat-id',
    ]);
    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledTimes(1);
    expect(
      curationRepository.markStaleByCategoryIds.mock.calls[0],
    ).toHaveLength(1);
  });

  it('scopes attribute invalidation to the provided city', async () => {
    curationRepository.markStaleByAttributeId.mockResolvedValue(1);

    const staleCount = await service.invalidateAttribute('attr-id', 'city-a');

    expect(curationRepository.markStaleByAttributeId).toHaveBeenCalledWith(
      'attr-id',
      'city-a',
    );
    expect(staleCount).toBe(1);
  });

  it('does not stale establishments in city B when city A is scoped', async () => {
    taxonomyAdminRepository.listDescendantCategoryIds.mockResolvedValue([]);
    curationRepository.markStaleByCategoryIds.mockResolvedValue(3);

    await service.invalidateCategorySubtree('cat-id', 'city-a');

    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledWith(
      ['cat-id'],
      'city-a',
    );
    expect(curationRepository.markStaleByCategoryIds).not.toHaveBeenCalledWith(
      ['cat-id'],
      'city-b',
    );
  });

  it('preserves sort_order no-stale behavior via global single-arg calls', async () => {
    taxonomyAdminRepository.listDescendantCategoryIds.mockResolvedValue([]);
    curationRepository.markStaleByCategoryIds.mockResolvedValue(0);

    const staleCount = await service.invalidateCategorySubtree('cat-id');

    expect(staleCount).toBe(0);
    expect(curationRepository.markStaleByCategoryIds).toHaveBeenCalledWith([
      'cat-id',
    ]);
  });
});
