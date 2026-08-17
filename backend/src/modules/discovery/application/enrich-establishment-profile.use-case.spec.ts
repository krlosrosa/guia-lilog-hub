import { Test } from '@nestjs/testing';

import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { EnrichEstablishmentProfileUseCase } from '~/modules/discovery/application/enrich-establishment-profile.use-case';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';

describe('EnrichEstablishmentProfileUseCase', () => {
  const baseSource = {
    establishmentId: 'est-1',
    cityId: 'city-a',
    name: 'Barbearia Central',
    description: 'Cortes masculinos',
    neighborhood: 'Centro',
    cityName: 'São Paulo',
    category: {
      categoryId: 'cat-root',
      categorySlug: 'beleza',
      categoryName: 'Beleza',
      subcategoryId: 'cat-sub',
      subcategorySlug: 'barbearia',
      subcategoryName: 'Barbearia',
      legacyEnum: 'BEAUTY',
    },
    attributeNames: [],
    synonyms: [],
  };

  let useCase: EnrichEstablishmentProfileUseCase;
  let findEstablishmentSemanticSource: ReturnType<typeof vi.fn>;
  let findCategoryIdBySlug: ReturnType<typeof vi.fn>;
  let findAttributeIdsBySlugs: ReturnType<typeof vi.fn>;
  let findIndexState: ReturnType<typeof vi.fn>;
  let upsertProfile: ReturnType<typeof vi.fn>;
  let generate: ReturnType<typeof vi.fn>;
  let profileSelectLimit: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findEstablishmentSemanticSource = vi.fn();
    findCategoryIdBySlug = vi.fn();
    findAttributeIdsBySlugs = vi.fn().mockResolvedValue(new Map());
    findIndexState = vi.fn();
    upsertProfile = vi.fn();
    generate = vi.fn();
    profileSelectLimit = vi.fn().mockResolvedValue([]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        EnrichEstablishmentProfileUseCase,
        SemanticTextService,
        {
          provide: TaxonomyRepository,
          useValue: {
            findEstablishmentSemanticSource,
            findCategoryIdBySlug,
            findAttributeIdsBySlugs,
            findCategoryIdByLegacyEnum: vi.fn(),
            findSynonymsForCategoryIds: vi.fn(),
          },
        },
        {
          provide: SemanticIndexRepository,
          useValue: {
            findIndexState,
            upsertProfile,
            markFailed: vi.fn(),
          },
        },
        {
          provide: AiTextProviderPort,
          useValue: { generate },
        },
        {
          provide: DrizzleService,
          useValue: {
            db: {
              select: vi.fn().mockReturnValue({
                from: vi.fn().mockReturnValue({
                  where: vi.fn().mockReturnValue({
                    limit: profileSelectLimit,
                  }),
                }),
              }),
              insert: vi.fn().mockReturnValue({
                values: vi.fn().mockReturnValue({
                  onConflictDoNothing: vi.fn().mockResolvedValue(undefined),
                }),
              }),
            },
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(EnrichEstablishmentProfileUseCase);
  });

  it('resolves suggestedCategorySlug to suggestedCategoryId when slug exists', async () => {
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findIndexState.mockResolvedValue(null);
    findCategoryIdBySlug.mockResolvedValue('cat-suggested');
    generate.mockResolvedValue({
      services: ['corte'],
      specialties: [],
      keywords: [],
      attributeSlugs: [],
      suggestedCategorySlug: 'barbearia-premium',
      confidence: 'HIGH',
    });

    const result = await useCase.execute({ establishmentId: 'est-1' });

    expect(result.enriched).toBe(true);
    expect(findCategoryIdBySlug).toHaveBeenCalledWith('barbearia-premium');
    expect(upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        suggestedCategoryId: 'cat-suggested',
      }),
    );
  });

  it('persists null suggestedCategoryId when slug is unknown', async () => {
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findIndexState.mockResolvedValue(null);
    findCategoryIdBySlug.mockResolvedValue(null);
    generate.mockResolvedValue({
      services: ['corte'],
      specialties: [],
      keywords: [],
      attributeSlugs: [],
      suggestedCategorySlug: 'inexistente',
      confidence: 'MEDIUM',
    });

    await useCase.execute({ establishmentId: 'est-1' });

    expect(upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        suggestedCategoryId: null,
      }),
    );
  });

  it('does not change sourceHash when resolving suggested category', async () => {
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findIndexState.mockResolvedValue(null);
    findCategoryIdBySlug.mockResolvedValue('cat-suggested');
    generate.mockResolvedValue({
      services: ['corte'],
      specialties: [],
      keywords: [],
      attributeSlugs: [],
      suggestedCategorySlug: 'barbearia-premium',
      confidence: 'HIGH',
    });

    const semanticTextService = new SemanticTextService();
    const expectedHash = semanticTextService.computeSourceHash({
      name: baseSource.name,
      description: baseSource.description,
      categorySlug: baseSource.category.categorySlug,
      subcategorySlug: baseSource.category.subcategorySlug,
      categoryName: baseSource.category.categoryName,
      subcategoryName: baseSource.category.subcategoryName,
    });

    const result = await useCase.execute({ establishmentId: 'est-1' });

    expect(result.sourceHash).toBe(expectedHash);
    expect(upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({ sourceHash: expectedHash }),
    );
  });

  it('skips enrichment when profile source is OWNER', async () => {
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findIndexState.mockResolvedValue(null);
    profileSelectLimit.mockResolvedValue([{ source: 'OWNER' }]);

    const result = await useCase.execute({ establishmentId: 'est-1' });

    expect(result.skippedOwnerProfile).toBe(true);
    expect(generate).not.toHaveBeenCalled();
  });
});
