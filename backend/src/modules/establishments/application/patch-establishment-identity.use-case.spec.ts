import { Test } from '@nestjs/testing';

import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import { PatchEstablishmentIdentityUseCase } from '~/modules/establishments/application/patch-establishment-identity.use-case';
import {
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

const RESTAURANT_CATEGORY_ID = '33333333-3333-4333-8333-333333333333';
describe('PatchEstablishmentIdentityUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: PatchEstablishmentIdentityUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let existsSlugInCity: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  beforeEach(async () => {
    findById = vi.fn();
    existsSlugInCity = vi.fn();
    save = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PatchEstablishmentIdentityUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById, existsSlugInCity, save },
        },
        {
          provide: SemanticIndexTriggerService,
          useValue: { triggerIfSourceChanged: vi.fn() },
        },
      ],
    }).compile();

    useCase = moduleRef.get(PatchEstablishmentIdentityUseCase);
  });

  it('updates identity fields and recalculates completeness', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      description: 'Melhor pão da cidade',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.description).toBe('Melhor pão da cidade');
      expect(result.establishment.isComplete).toBe(false);
    }

    expect(save).toHaveBeenCalledWith(establishment);
  });

  it('returns ESTABLISHMENT_SLUG_DUPLICATE when slug collides in city', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );
    existsSlugInCity.mockResolvedValue(true);

    const result = await useCase.execute({
      ...scopedInput,
      slug: 'outra-padaria',
    });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_SLUG_DUPLICATE_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('preserves other sections on partial identity patch', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    establishment.applyClassification({
      leafCategoryId: RESTAURANT_CATEGORY_ID,
      categoryId: RESTAURANT_CATEGORY_ID,
      subcategoryId: null,
      categoryName: 'Restaurante',
      subcategoryName: null,
      categorySource: 'OWNER',
    });
    establishment.updateProfile({
      address: {        cep: '17015-010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
      },
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      name: 'Padaria Nova',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.name).toBe('Padaria Nova');
      expect(result.establishment.categoryId).toBe(RESTAURANT_CATEGORY_ID);
      expect(result.establishment.street).toBe('Av. Nações Unidas');
    }
  });
});
