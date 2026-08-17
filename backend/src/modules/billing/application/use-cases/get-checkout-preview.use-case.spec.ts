import { Test } from '@nestjs/testing';

import { GetCheckoutPreviewUseCase } from '~/modules/billing/application/use-cases/get-checkout-preview.use-case';
import { CITY_PRICE_NOT_CONFIGURED_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

describe('GetCheckoutPreviewUseCase', () => {
  let useCase: GetCheckoutPreviewUseCase;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let getCityPriceDetail: ReturnType<typeof vi.fn>;
  let findActiveByCity: ReturnType<typeof vi.fn>;

  const ownerId = '22222222-2222-4222-8222-222222222222';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const establishmentId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  beforeEach(async () => {
    resolveForOwner = vi.fn();
    getCityPriceDetail = vi.fn();
    findActiveByCity = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetCheckoutPreviewUseCase,
        {
          provide: EstablishmentsFacade,
          useValue: { resolveForOwner },
        },
        {
          provide: CityPriceRepository,
          useValue: { getCityPriceDetail },
        },
        {
          provide: FranchiseesFacade,
          useValue: { findActiveByCity },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetCheckoutPreviewUseCase);

    resolveForOwner.mockResolvedValue({
      success: true,
      establishment: new Establishment({
        id: establishmentId,
        ownerId,
        cityId,
        name: 'Shop',
        slug: 'shop',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    });
    getCityPriceDetail.mockResolvedValue({
      cityId,
      cityName: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru',
      monthlyPrice: 99.9,
      pricingStatus: 'PRICED',
      updatedAt: '2026-08-13T00:00:00.000Z',
    });
    findActiveByCity.mockResolvedValue(null);
  });

  it('returns checkout quote for priced city', async () => {
    const result = await useCase.execute({
      ownerId,
      cityId,
      establishmentId,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.quote.monthlyPrice).toBe(99.9);
      expect(result.quote.split).toBeNull();
    }
  });

  it('returns CITY_PRICE_NOT_CONFIGURED when city has no price', async () => {
    getCityPriceDetail.mockResolvedValue({
      cityId,
      cityName: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru',
      monthlyPrice: null,
      pricingStatus: 'AWAITING_PRICING',
      updatedAt: null,
    });

    const result = await useCase.execute({
      ownerId,
      cityId,
      establishmentId,
    });

    expect(result).toEqual({
      success: false,
      reason: CITY_PRICE_NOT_CONFIGURED_REASON,
    });
  });
});
