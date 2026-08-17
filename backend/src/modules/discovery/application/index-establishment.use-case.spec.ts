import { Test } from '@nestjs/testing';

import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { EnrichEstablishmentProfileUseCase } from '~/modules/discovery/application/enrich-establishment-profile.use-case';
import { IndexEstablishmentUseCase } from '~/modules/discovery/application/index-establishment.use-case';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';

describe('IndexEstablishmentUseCase', () => {
  const cityId = 'city-a';
  const categoryId = 'cat-root';
  const subcategoryId = 'cat-sub';

  const baseSource = {
    establishmentId: 'est-1',
    cityId,
    name: 'Barbearia Central',
    description: 'Cortes masculinos',
    neighborhood: 'Centro',
    cityName: 'São Paulo',
    category: {
      categoryId,
      categorySlug: 'beleza',
      categoryName: 'Beleza',
      subcategoryId,
      subcategorySlug: 'barbearia',
      subcategoryName: 'Barbearia',
      legacyEnum: 'BEAUTY',
    },
    attributeNames: ['Wi-Fi'],
    synonyms: [],
  };

  const profileRow = {
    services: ['corte masculino'],
    specialties: ['degradê'],
    keywords: ['barba'],
  };

  let useCase: IndexEstablishmentUseCase;
  let semanticTextService: SemanticTextService;
  let findEstablishmentSemanticSource: ReturnType<typeof vi.fn>;
  let findSynonymsForCategoryIds: ReturnType<typeof vi.fn>;
  let findIndexState: ReturnType<typeof vi.fn>;
  let upsertEmbedding: ReturnType<typeof vi.fn>;
  let embed: ReturnType<typeof vi.fn>;
  let enrichExecute: ReturnType<typeof vi.fn>;
  let profileSelectLimit: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findEstablishmentSemanticSource = vi.fn();
    findSynonymsForCategoryIds = vi.fn();
    findIndexState = vi.fn();
    upsertEmbedding = vi.fn();
    embed = vi.fn();
    enrichExecute = vi.fn();
    profileSelectLimit = vi.fn().mockResolvedValue([profileRow]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        IndexEstablishmentUseCase,
        SemanticTextService,
        {
          provide: EnrichEstablishmentProfileUseCase,
          useValue: { execute: enrichExecute },
        },
        {
          provide: TaxonomyRepository,
          useValue: {
            findEstablishmentSemanticSource,
            findSynonymsForCategoryIds,
            findCategoryIdByLegacyEnum: vi.fn(),
            findCategoryIdBySlug: vi.fn(),
            findAttributeIdsBySlugs: vi.fn(),
          },
        },
        {
          provide: SemanticIndexRepository,
          useValue: {
            findIndexState,
            upsertEmbedding,
            markFailed: vi.fn(),
          },
        },
        {
          provide: AiEmbeddingProviderPort,
          useValue: {
            embed,
            model: 'text-embedding-test',
            dimensions: 3,
          },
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
            },
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(IndexEstablishmentUseCase);
    semanticTextService = moduleRef.get(SemanticTextService);
  });

  function buildExpectedHash(synonyms: string[]): string {
    const canonicalText = semanticTextService.buildCanonicalText({
      name: baseSource.name,
      categoryName: baseSource.category.categoryName,
      subcategoryName: baseSource.category.subcategoryName,
      services: profileRow.services,
      specialties: profileRow.specialties,
      attributeNames: baseSource.attributeNames,
      synonyms: [...synonyms, ...profileRow.keywords],
      neighborhood: baseSource.neighborhood,
      cityName: baseSource.cityName,
    });

    return semanticTextService.computeContentHash(canonicalText);
  }

  it('passes cityId when fetching category synonyms', async () => {
    enrichExecute.mockResolvedValue({
      enriched: true,
      skippedOwnerProfile: false,
      sourceHash: 'hash',
    });
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findSynonymsForCategoryIds.mockResolvedValue(['barbeiro']);
    findIndexState.mockResolvedValue(null);
    embed.mockResolvedValue([{ vector: [0.1, 0.2, 0.3] }]);

    await useCase.execute({ establishmentId: 'est-1' });

    expect(findSynonymsForCategoryIds).toHaveBeenCalledWith(
      [categoryId, subcategoryId],
      cityId,
    );
  });

  it('keeps contentHash unchanged for cities without local synonyms (hash neutrality)', async () => {
    const legacyGlobalSynonyms = ['barbeiro', 'cortar cabelo'];
    const expectedHash = buildExpectedHash(legacyGlobalSynonyms);

    enrichExecute.mockResolvedValue({
      enriched: false,
      skippedOwnerProfile: false,
      sourceHash: 'hash',
    });
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findSynonymsForCategoryIds.mockResolvedValue(legacyGlobalSynonyms);
    findIndexState.mockResolvedValue({
      contentHash: expectedHash,
      status: 'INDEXED',
    });

    const result = await useCase.execute({ establishmentId: 'est-1' });

    expect(result).toEqual({
      indexed: false,
      skipped: true,
      reason: 'UNCHANGED',
    });
    expect(findSynonymsForCategoryIds).toHaveBeenCalledWith(
      [categoryId, subcategoryId],
      cityId,
    );
    expect(embed).not.toHaveBeenCalled();
  });

  it('changes contentHash when a local synonym is included', async () => {
    const legacyGlobalSynonyms = ['barbeiro', 'cortar cabelo'];
    const withLocalSynonym = [...legacyGlobalSynonyms, 'padoca local'];
    const legacyHash = buildExpectedHash(legacyGlobalSynonyms);
    const localHash = buildExpectedHash(withLocalSynonym);

    expect(localHash).not.toBe(legacyHash);

    enrichExecute.mockResolvedValue({
      enriched: true,
      skippedOwnerProfile: false,
      sourceHash: 'hash',
    });
    findEstablishmentSemanticSource.mockResolvedValue(baseSource);
    findSynonymsForCategoryIds.mockResolvedValue(withLocalSynonym);
    findIndexState.mockResolvedValue({
      contentHash: legacyHash,
      status: 'INDEXED',
    });
    embed.mockResolvedValue([{ vector: [0.1, 0.2, 0.3] }]);

    const result = await useCase.execute({ establishmentId: 'est-1' });

    expect(result.indexed).toBe(true);
    expect(upsertEmbedding).toHaveBeenCalledWith(
      expect.objectContaining({ contentHash: localHash }),
    );
  });
});
