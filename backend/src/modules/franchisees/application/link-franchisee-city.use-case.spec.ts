import { Test } from '@nestjs/testing';

import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import { LinkFranchiseeCityUseCase } from '~/modules/franchisees/application/link-franchisee-city.use-case';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('LinkFranchiseeCityUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const cityId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  let existing: Franchisee;

  let useCase: LinkFranchiseeCityUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let findCityById: ReturnType<typeof vi.fn>;
  let hasActiveFranchiseeOnCity: ReturnType<typeof vi.fn>;
  let linkCity: ReturnType<typeof vi.fn>;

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
    linkCity = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        LinkFranchiseeCityUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findById,
            hasActiveFranchiseeOnCity,
            linkCity,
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

    useCase = moduleRef.get(LinkFranchiseeCityUseCase);
  });

  it('links an additional city when franchisee exists and city is available', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(
      new City({
        id: cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(false);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({ success: true });
    expect(hasActiveFranchiseeOnCity).toHaveBeenCalledWith(cityId, franchiseeId);
    expect(linkCity).toHaveBeenCalledWith(franchiseeId, cityId);
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(findCityById).not.toHaveBeenCalled();
    expect(linkCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_INACTIVE when city is inactive', async () => {
    findById.mockResolvedValue(existing);
    const inactiveCity = City.createNew({
      name: 'Recife',
      stateCode: 'PE',
      slug: 'recife-pe',
    });
    inactiveCity.setActive(false);
    findCityById.mockResolvedValue(inactiveCity);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_INACTIVE_REASON,
    });
    expect(linkCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_INACTIVE when city does not exist', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(null);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_INACTIVE_REASON,
    });
    expect(linkCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_CITY_OCCUPIED when another active franchisee has the city', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(
      new City({
        id: cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(true);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_CITY_OCCUPIED_REASON,
    });
    expect(linkCity).not.toHaveBeenCalled();
  });

  it('links city when only inactive franchisees occupy it (RF14)', async () => {
    findById.mockResolvedValue(existing);
    findCityById.mockResolvedValue(
      new City({
        id: cityId,
        name: 'São Paulo',
        stateCode: 'SP',
        slug: 'sao-paulo-sp',
      }),
    );
    hasActiveFranchiseeOnCity.mockResolvedValue(false);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({ success: true });
    expect(linkCity).toHaveBeenCalledWith(franchiseeId, cityId);
  });
});
