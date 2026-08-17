import { Test } from '@nestjs/testing';

import { PatchEstablishmentContactUseCase } from '~/modules/establishments/application/patch-establishment-contact.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

const RESTAURANT_CATEGORY_ID = '33333333-3333-4333-8333-333333333333';

function seedRestaurantClassification(establishment: Establishment): void {
  establishment.applyClassification({
    leafCategoryId: RESTAURANT_CATEGORY_ID,
    categoryId: RESTAURANT_CATEGORY_ID,
    subcategoryId: null,
    categoryName: 'Restaurante',
    subcategoryName: null,
    categorySource: 'OWNER',
  });
}

describe('PatchEstablishmentContactUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: PatchEstablishmentContactUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  beforeEach(async () => {
    findById = vi.fn();
    save = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PatchEstablishmentContactUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById, save },
        },
      ],
    }).compile();

    useCase = moduleRef.get(PatchEstablishmentContactUseCase);
  });

  it('updates contact and completes establishment when profile is filled', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    seedRestaurantClassification(establishment);
    establishment.updateProfile({
      address: {
        cep: '17015-010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
      },
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      phone: '(14) 99999-8888',
      email: 'contato@padaria.com',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.phone).toBe('14999998888');
      expect(result.establishment.email).toBe('contato@padaria.com');
      expect(result.establishment.isComplete).toBe(true);
    }

    expect(save).toHaveBeenCalledWith(establishment);
  });

  it('preserves identity and profile on partial contact patch', async () => {
    const establishment = new Establishment({
      id: establishmentId,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    seedRestaurantClassification(establishment);
    establishment.updateProfile({
      address: {
        cep: '17015-010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
      },
    });

    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      ...scopedInput,
      whatsapp: '(14) 98888-7777',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.whatsapp).toBe('14988887777');
      expect(result.establishment.categoryId).toBe(RESTAURANT_CATEGORY_ID);
      expect(result.establishment.name).toBe('Padaria Central');
    }
  });
});
