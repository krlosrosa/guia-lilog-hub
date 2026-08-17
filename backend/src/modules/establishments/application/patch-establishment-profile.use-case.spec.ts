import { Test } from '@nestjs/testing';

import { EstablishmentTaxonomyFacade } from '~/modules/discovery/application/facades/establishment-taxonomy.facade';
import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import { PatchEstablishmentProfileUseCase } from '~/modules/establishments/application/patch-establishment-profile.use-case';
import {
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('PatchEstablishmentProfileUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';
  const categoryId = '33333333-3333-4333-8333-333333333333';

  let useCase: PatchEstablishmentProfileUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let findByIdForOwner: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let updateClassification: ReturnType<typeof vi.fn>;
  let listOptions: ReturnType<typeof vi.fn>;
  let saveOwnerAttributes: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  beforeEach(async () => {
    findById = vi.fn();
    findByIdForOwner = vi.fn();
    save = vi.fn();
    updateClassification = vi.fn();
    listOptions = vi.fn(async () => ({
      categories: [
        {
          id: categoryId,
          name: 'Serviços',
          slug: 'servicos',
          parentId: null,
          scope: 'GLOBAL' as const,
        },
      ],
      attributes: [],
    }));
    saveOwnerAttributes = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PatchEstablishmentProfileUseCase,
        {
          provide: EstablishmentRepository,
          useValue: {
            findById,
            findByIdForOwner,
            save,
            updateClassification,
          },
        },
        {
          provide: EstablishmentTaxonomyFacade,
          useValue: {
            listOptions,
            saveOwnerAttributes,
          },
        },
        {
          provide: SemanticIndexTriggerService,
          useValue: { triggerIfSourceChanged: vi.fn() },
        },
      ],
    }).compile();

    useCase = moduleRef.get(PatchEstablishmentProfileUseCase);
  });

  it('updates profile address and taxonomy classification', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    findById.mockResolvedValue(establishment);
    findByIdForOwner.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
        leafCategoryId: categoryId,
        categoryId,
        categoryName: 'Serviços',
        categorySource: 'OWNER',
        cep: '17015010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
        phone: '14999998888',
      }),
    );

    const result = await useCase.execute({
      ...scopedInput,
      categoryId,
      attributeIds: [],
      address: {
        cep: '17015-010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.categoryId).toBe(categoryId);
      expect(result.establishment.categorySource).toBe('OWNER');
      expect(result.establishment.street).toBe('Av. Nações Unidas');
    }

    expect(updateClassification).toHaveBeenCalledWith(
      establishmentId,
      categoryId,
      'OWNER',
    );
    expect(saveOwnerAttributes).toHaveBeenCalledWith(establishmentId, []);
    expect(save).toHaveBeenCalled();
  });

  it('returns ESTABLISHMENT_CATEGORY_NOT_IN_CITY for invalid taxonomy selection', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );

    listOptions.mockResolvedValueOnce({
      categories: [],
      attributes: [],
    });

    const result = await useCase.execute({
      ...scopedInput,
      categoryId: '99999999-9999-4999-8999-999999999999',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
    });
  });
});
