import { Test } from '@nestjs/testing';

import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import { SwapFranchiseeCityUseCase } from '~/modules/franchisees/application/swap-franchisee-city.use-case';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('SwapFranchiseeCityUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const fromCityId = '33333333-3333-4333-8333-333333333333';
  const toCityId = '44444444-4444-4444-8444-444444444444';
  let existing: Franchisee;

  let useCase: SwapFranchiseeCityUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let findCityById: ReturnType<typeof vi.fn>;
  let hasActiveFranchiseeOnCity: ReturnType<typeof vi.fn>;
  let swapCity: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = new Franchisee({
      id: franchiseeId,
      userId: '22222222-2222-4222-8222-222222222222',
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
    });

    findById = vi.fn();
    findCityById = vi.fn();
    hasActiveFranchiseeOnCity = vi.fn();
    swapCity = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        SwapFranchiseeCityUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findById,
            hasActiveFranchiseeOnCity,
            swapCity,
          },
        },
        {
          provide: CityRepository,
          useValue: { findById: findCityById },
        },
        {
          provide: SplitSyncJobEnqueuer,
          useValue: { enqueueForCities: vi.fn(async () => undefined) },
        },
      ],
    }).compile();

    useCase = moduleRef.get(SwapFranchiseeCityUseCase);
  });

  it('atomically swaps fromCityId for toCityId when destination is available', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(
      new City({
        id: toCityId,
        name: 'Campinas',
        stateCode: 'SP',
        slug: 'campinas-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(false);

    const result = await useCase.execute({
      franchiseeId,
      fromCityId,
      toCityId,
    });

    expect(result).toEqual({ success: true });
    expect(hasActiveFranchiseeOnCity).toHaveBeenCalledWith(
      toCityId,
      franchiseeId,
    );
    expect(swapCity).toHaveBeenCalledWith(franchiseeId, fromCityId, toCityId);
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({
      franchiseeId,
      fromCityId,
      toCityId,
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(findCityById).not.toHaveBeenCalled();
    expect(swapCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_INACTIVE when destination city is inactive', async () => {
    findById.mockResolvedValue(existing);
    const inactiveCity = City.createNew({
      name: 'Recife',
      stateCode: 'PE',
      slug: 'recife-pe',
    });
    inactiveCity.setActive(false);
    findCityById.mockResolvedValue(inactiveCity);

    const result = await useCase.execute({
      franchiseeId,
      fromCityId,
      toCityId,
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_INACTIVE_REASON,
    });
    expect(swapCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_INACTIVE when destination city does not exist', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(null);

    const result = await useCase.execute({
      franchiseeId,
      fromCityId,
      toCityId,
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_INACTIVE_REASON,
    });
    expect(swapCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_OCCUPIED when destination has another active franchisee', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(
      new City({
        id: toCityId,
        name: 'Campinas',
        stateCode: 'SP',
        slug: 'campinas-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(true);

    const result = await useCase.execute({
      franchiseeId,
      fromCityId,
      toCityId,
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_OCCUPIED_REASON,
    });
    expect(swapCity).not.toHaveBeenCalled();
  });

  it('swaps when destination is only linked to inactive franchisees (RF14)', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(
      new City({
        id: toCityId,
        name: 'Campinas',
        stateCode: 'SP',
        slug: 'campinas-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(false);

    const result = await useCase.execute({
      franchiseeId,
      fromCityId,
      toCityId,
    });

    expect(result).toEqual({ success: true });
    expect(swapCity).toHaveBeenCalledWith(franchiseeId, fromCityId, toCityId);
  });
});
