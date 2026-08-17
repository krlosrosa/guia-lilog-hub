import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import { ListPublicEstablishmentsUseCase } from '~/modules/establishments/application/list-public-establishments.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('ListPublicEstablishmentsUseCase', () => {
  let useCase: ListPublicEstablishmentsUseCase;
  let findActiveBySlug: ReturnType<typeof vi.fn>;
  let listPublicByCity: ReturnType<typeof vi.fn>;
  let getPublicUrl: ReturnType<typeof vi.fn>;
  let configGet: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findActiveBySlug = vi.fn();
    listPublicByCity = vi.fn();
    getPublicUrl = vi.fn((key: string | null) =>
      key ? `http://media.test/${key}` : null,
    );
    configGet = vi.fn((_key: string, defaultValue?: unknown) => defaultValue);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListPublicEstablishmentsUseCase,
        {
          provide: ConfigService,
          useValue: { get: configGet },
        },
        {
          provide: CityRepository,
          useValue: { findActiveBySlug },
        },
        {
          provide: EstablishmentRepository,
          useValue: { listPublicByCity },
        },
        {
          provide: MediaStoragePort,
          useValue: { getPublicUrl },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListPublicEstablishmentsUseCase);
  });

  it('returns CITY_NOT_FOUND when slug does not resolve an active city', async () => {
    findActiveBySlug.mockResolvedValue(null);

    const result = await useCase.execute({ citySlug: 'missing-city' });

    expect(result).toEqual({
      success: false,
      reason: CITY_NOT_FOUND_REASON,
    });
    expect(listPublicByCity).not.toHaveBeenCalled();
  });

  it('maps active complete establishments to public DTOs with coverUrl', async () => {
    const city = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru-sp',
      hostname: 'bauru.guia.local',
    });
    findActiveBySlug.mockResolvedValue(city);
    listPublicByCity.mockResolvedValue({
      items: [
        {
          id: 'est-1',
          name: 'Restaurante Central',
          slug: 'restaurante-central',
          category: 'RESTAURANT',
          addressSummary: 'Rua A, 10 — Centro',
          coverPhotoKey: 'establishments/est-1/cover/a.jpg',
        },
      ],
      total: 1,
    });

    const result = await useCase.execute({
      citySlug: 'bauru-sp',
      page: 1,
      limit: 20,
    });

    expect(result).toEqual({
      success: true,
      result: {
        data: [
          {
            id: 'est-1',
            name: 'Restaurante Central',
            slug: 'restaurante-central',
            category: 'RESTAURANT',
            addressSummary: 'Rua A, 10 — Centro',
            coverUrl:
              'http://media.test/establishments/est-1/cover/a.jpg',
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      },
    });
    expect(listPublicByCity).toHaveBeenCalledWith({
      cityId: city.id,
      page: 1,
      limit: 20,
      applyBillingVitrineGate: false,
    });
    expect(result.success && result.result.data[0]).not.toHaveProperty(
      'ownerId',
    );
  });

  it('passes applyBillingVitrineGate=true when the flag is enabled', async () => {
    const city = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru-sp',
      hostname: 'bauru.guia.local',
    });
    findActiveBySlug.mockResolvedValue(city);
    listPublicByCity.mockResolvedValue({ items: [], total: 0 });
    configGet.mockImplementation((key: string, defaultValue?: unknown) => {
      if (key === 'BILLING_VITRINE_GATE_ENABLED') {
        return true;
      }

      return defaultValue;
    });

    await useCase.execute({ citySlug: 'bauru-sp' });

    expect(listPublicByCity).toHaveBeenCalledWith({
      cityId: city.id,
      page: 1,
      limit: 20,
      applyBillingVitrineGate: true,
    });
  });
});
