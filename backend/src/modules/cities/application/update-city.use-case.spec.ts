import { Test } from '@nestjs/testing';

import { UpdateCityUseCase } from '~/modules/cities/application/update-city.use-case';
import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_NOT_FOUND_REASON,
  CITY_SLUG_DUPLICATE_REASON,
} from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('UpdateCityUseCase', () => {
  const cityId = '11111111-1111-4111-8111-111111111111';
  let existing: City;

  let useCase: UpdateCityUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let existsByNameAndState: ReturnType<typeof vi.fn>;
  let existsBySlug: ReturnType<typeof vi.fn>;
  let existsByHostname: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = new City({
      id: cityId,
      name: 'Original',
      stateCode: 'SP',
      slug: 'original-sp',
      hostname: 'original.example.com',
    });

    findById = vi.fn();
    existsByNameAndState = vi.fn();
    existsBySlug = vi.fn();
    existsByHostname = vi.fn();
    save = vi.fn(async (city: City) => city);

    const moduleRef = await Test.createTestingModule({
      providers: [
        UpdateCityUseCase,
        {
          provide: CityRepository,
          useValue: {
            findById,
            existsByNameAndState,
            existsBySlug,
            existsByHostname,
            save,
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(UpdateCityUseCase);
  });

  it('updates city when found and unique', async () => {
    findById.mockResolvedValue(existing);
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(false);
    existsByHostname.mockResolvedValue(false);

    const result = await useCase.execute({
      id: cityId,
      name: 'Campinas',
      stateCode: 'SP',
      slug: 'campinas-sp',
      hostname: 'campinas.example.com',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.city.name).toBe('Campinas');
      expect(result.city.slug).toBe('campinas-sp');
      expect(result.city.hostname).toBe('campinas.example.com');
    }
    expect(existsByNameAndState).toHaveBeenCalledWith(
      'Campinas',
      'SP',
      cityId,
    );
    expect(existsBySlug).toHaveBeenCalledWith('campinas-sp', cityId);
    expect(existsByHostname).toHaveBeenCalledWith(
      'campinas.example.com',
      cityId,
    );
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('returns CITY_NOT_FOUND when id is missing', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({
      id: cityId,
      name: 'Campinas',
      stateCode: 'SP',
      slug: 'campinas-sp',
    });

    expect(result).toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns CITY_DUPLICATE on conflicting name+UF', async () => {
    findById.mockResolvedValue(existing);
    existsByNameAndState.mockResolvedValue(true);

    const result = await useCase.execute({
      id: cityId,
      name: 'Duplicate',
      stateCode: 'RJ',
      slug: 'duplicate-rj',
    });

    expect(result).toEqual({ success: false, reason: CITY_DUPLICATE_REASON });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns CITY_SLUG_DUPLICATE on conflicting slug', async () => {
    findById.mockResolvedValue(existing);
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(true);

    const result = await useCase.execute({
      id: cityId,
      name: 'Campinas',
      stateCode: 'SP',
      slug: 'campinas-sp',
    });

    expect(result).toEqual({
      success: false,
      reason: CITY_SLUG_DUPLICATE_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns CITY_HOSTNAME_DUPLICATE on conflicting hostname', async () => {
    findById.mockResolvedValue(existing);
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(false);
    existsByHostname.mockResolvedValue(true);

    const result = await useCase.execute({
      id: cityId,
      name: 'Campinas',
      stateCode: 'SP',
      slug: 'campinas-sp',
      hostname: 'campinas.example.com',
    });

    expect(result).toEqual({
      success: false,
      reason: CITY_HOSTNAME_DUPLICATE_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
