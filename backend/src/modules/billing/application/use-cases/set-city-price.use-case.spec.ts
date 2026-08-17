import { Test } from '@nestjs/testing';

import { SetCityPriceUseCase } from '~/modules/billing/application/use-cases/set-city-price.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';

describe('SetCityPriceUseCase', () => {
  let useCase: SetCityPriceUseCase;
  let cityExists: ReturnType<typeof vi.fn>;
  let findByCityId: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let getCityPriceDetail: ReturnType<typeof vi.fn>;

  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  beforeEach(async () => {
    cityExists = vi.fn();
    findByCityId = vi.fn();
    save = vi.fn();
    getCityPriceDetail = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        SetCityPriceUseCase,
        {
          provide: CityPriceRepository,
          useValue: { cityExists, findByCityId, save, getCityPriceDetail },
        },
      ],
    }).compile();

    useCase = moduleRef.get(SetCityPriceUseCase);
  });

  it('returns CITY_NOT_FOUND when city does not exist', async () => {
    cityExists.mockResolvedValue(false);

    const result = await useCase.execute({ cityId, monthlyPrice: 99.9 });

    expect(result).toEqual({
      success: false,
      reason: CITY_NOT_FOUND_REASON,
    });
  });

  it('creates a new city price when none exists', async () => {
    cityExists.mockResolvedValue(true);
    findByCityId.mockResolvedValue(null);
    getCityPriceDetail.mockResolvedValue({
      cityId,
      cityName: 'Curitiba',
      stateCode: 'PR',
      slug: 'curitiba-pr',
      monthlyPrice: 99.9,
      pricingStatus: 'PRICED',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const result = await useCase.execute({ cityId, monthlyPrice: 99.9 });

    expect(save).toHaveBeenCalledOnce();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.cityPrice.monthlyPrice).toBe(99.9);
    }
  });

  it('updates existing price without affecting grandfathering contract (RF04)', async () => {
    const { CityPrice } = await import('~/modules/billing/domain/city-price.entity');
    const existing = CityPrice.createNew({ cityId, monthlyPrice: 49.9 });

    cityExists.mockResolvedValue(true);
    findByCityId.mockResolvedValue(existing);
    getCityPriceDetail.mockResolvedValue({
      cityId,
      cityName: 'Curitiba',
      stateCode: 'PR',
      slug: 'curitiba-pr',
      monthlyPrice: 79.9,
      pricingStatus: 'PRICED',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });

    const result = await useCase.execute({ cityId, monthlyPrice: 79.9 });

    expect(save).toHaveBeenCalledWith(existing);
    expect(existing.monthlyPrice.toDecimalBrl()).toBe(79.9);
    expect(result.success).toBe(true);
  });
});
