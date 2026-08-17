import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import { GetPublicEstablishmentUseCase } from '~/modules/establishments/application/get-public-establishment.use-case';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import { ESTABLISHMENT_NOT_FOUND_REASON } from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

const CITY_ID = 'city-1';
const ESTABLISHMENT_ID = 'est-1';

function buildEstablishment(
  overrides: Partial<ConstructorParameters<typeof Establishment>[0]> = {},
) {
  return new Establishment({
    id: ESTABLISHMENT_ID,
    ownerId: 'owner-1',
    cityId: CITY_ID,
    name: 'Padaria Teste',
    slug: 'padaria-teste',
    street: 'Rua A',
    number: '10',
    neighborhood: 'Centro',
    isComplete: true,
    isActive: true,
    ...overrides,
  });
}

describe('GetPublicEstablishmentUseCase', () => {
  let useCase: GetPublicEstablishmentUseCase;
  let findActiveBySlug: ReturnType<typeof vi.fn>;
  let findById: ReturnType<typeof vi.fn>;
  let listByEstablishmentId: ReturnType<typeof vi.fn>;
  let getPublicUrl: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findActiveBySlug = vi.fn();
    findById = vi.fn();
    listByEstablishmentId = vi.fn().mockResolvedValue([]);
    getPublicUrl = vi.fn().mockReturnValue(null);

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetPublicEstablishmentUseCase,
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn().mockReturnValue(false),
          },
        },
        {
          provide: CityRepository,
          useValue: { findActiveBySlug },
        },
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: EstablishmentPhotoRepository,
          useValue: { listByEstablishmentId },
        },
        {
          provide: MediaStoragePort,
          useValue: { getPublicUrl },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetPublicEstablishmentUseCase);
  });

  it('returns CITY_NOT_FOUND when city slug is unknown', async () => {
    findActiveBySlug.mockResolvedValue(null);

    await expect(
      useCase.execute({ citySlug: 'unknown', establishmentId: ESTABLISHMENT_ID }),
    ).resolves.toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });
  });

  it('returns establishment detail when visible on vitrine', async () => {
    const city = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru',
      hostname: 'bauru.localhost',
    });
    const establishment = buildEstablishment({
      id: ESTABLISHMENT_ID,
      cityId: city.id,
    });

    findActiveBySlug.mockResolvedValue(city);
    findById.mockResolvedValue(establishment);

    const result = await useCase.execute({
      citySlug: 'bauru',
      establishmentId: ESTABLISHMENT_ID,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.establishment.name).toBe('Padaria Teste');
      expect(result.establishment.id).toBe(ESTABLISHMENT_ID);
    }
  });

  it('returns ESTABLISHMENT_NOT_FOUND when establishment is incomplete', async () => {
    const city = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru',
      hostname: 'bauru.localhost',
    });

    findActiveBySlug.mockResolvedValue(city);
    findById.mockResolvedValue(
      buildEstablishment({ id: ESTABLISHMENT_ID, isComplete: false }),
    );

    await expect(
      useCase.execute({ citySlug: 'bauru', establishmentId: ESTABLISHMENT_ID }),
    ).resolves.toEqual({ success: false, reason: ESTABLISHMENT_NOT_FOUND_REASON });
  });
});
