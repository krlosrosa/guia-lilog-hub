import { Test } from '@nestjs/testing';

import { GetEstablishmentUseCase } from '~/modules/establishments/application/get-establishment.use-case';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('GetEstablishmentUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const otherOwnerId = '33333333-3333-4333-8333-333333333333';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const otherCityId = '44444444-4444-4444-8444-444444444444';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: GetEstablishmentUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let listByEstablishmentId: ReturnType<typeof vi.fn>;

  const scopedInput = {
    establishmentId,
    ownerId,
    cityId,
  };

  beforeEach(async () => {
    findById = vi.fn();
    listByEstablishmentId = vi.fn().mockResolvedValue([]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetEstablishmentUseCase,
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: EstablishmentPhotoRepository,
          useValue: { listByEstablishmentId },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetEstablishmentUseCase);
  });

  it('returns establishment detail for matching tenant', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );

    const result = await useCase.execute(scopedInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.id).toBe(establishmentId);
      expect(result.establishment.name).toBe('Padaria Central');
      expect(result.establishment.photos).toEqual([]);
      expect(listByEstablishmentId).toHaveBeenCalledWith(establishmentId);
    }
  });

  it('includes lat and lng in establishment detail when present', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
        cep: '17015010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
        lat: -23.55052,
        lng: -46.633308,
        addressCity: 'São Paulo',
        addressState: 'SP',
      }),
    );

    const result = await useCase.execute(scopedInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.lat).toBe(-23.55052);
      expect(result.establishment.lng).toBe(-46.633308);
      expect(result.establishment.addressCity).toBe('São Paulo');
      expect(result.establishment.addressState).toBe('SP');
    }
  });

  it('includes gallery photos in establishment detail', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );
    listByEstablishmentId.mockResolvedValue([
      {
        id: '77777777-7777-4777-8777-777777777777',
        establishmentId,
        storageKey: 'establishments/66666666-6666-4666-8666-666666666666/gallery/photo-1.jpg',
        sortOrder: 0,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    const result = await useCase.execute(scopedInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.photos).toEqual([
        {
          id: '77777777-7777-4777-8777-777777777777',
          storageKey:
            'establishments/66666666-6666-4666-8666-666666666666/gallery/photo-1.jpg',
          sortOrder: 0,
        },
      ]);
    }
  });

  it('returns ESTABLISHMENT_NOT_FOUND when id is unknown', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute(scopedInput);

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
  });

  it('returns ESTABLISHMENT_FORBIDDEN for cross-owner access', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId: otherOwnerId,
        cityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );

    const result = await useCase.execute(scopedInput);

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });
  });

  it('returns ESTABLISHMENT_FORBIDDEN for cross-city access', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId,
        cityId: otherCityId,
        name: 'Padaria Central',
        slug: 'padaria-central',
      }),
    );

    const result = await useCase.execute(scopedInput);

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });
  });
});
