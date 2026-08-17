import { Test } from '@nestjs/testing';

import { ToggleCityStatusUseCase } from '~/modules/cities/application/toggle-city-status.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('ToggleCityStatusUseCase', () => {
  const cityId = '22222222-2222-4222-8222-222222222222';
  let existing: City;

  let useCase: ToggleCityStatusUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = City.createNew({
      name: 'Recife',
      stateCode: 'PE',
      slug: 'recife-pe',
    });

    findById = vi.fn();
    save = vi.fn(async (city: City) => city);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ToggleCityStatusUseCase,
        {
          provide: CityRepository,
          useValue: { findById, save },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ToggleCityStatusUseCase);
  });

  it('sets isActive and persists without soft delete', async () => {
    findById.mockResolvedValue(existing);

    const result = await useCase.execute({ id: cityId, isActive: false });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.city.isActive).toBe(false);
    }
    expect(existing.isDeleted).toBe(false);
    expect(save).toHaveBeenCalledWith(existing);
  });

  it('returns CITY_NOT_FOUND when city does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({ id: cityId, isActive: true });

    expect(result).toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });
    expect(save).not.toHaveBeenCalled();
  });
});
