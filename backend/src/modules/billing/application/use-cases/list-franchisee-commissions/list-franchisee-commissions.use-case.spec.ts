import { Test } from '@nestjs/testing';

import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import { ListFranchiseeCommissionsUseCase } from '~/modules/billing/application/use-cases/list-franchisee-commissions/list-franchisee-commissions.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import {
  FranchiseeRepository,
  type FranchiseeCityDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('ListFranchiseeCommissionsUseCase', () => {
  let useCase: ListFranchiseeCommissionsUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let findById: ReturnType<typeof vi.fn>;
  let listCommissions: ReturnType<typeof vi.fn>;

  const userId = '22222222-2222-4222-8222-222222222222';
  const franchiseeId = '33333333-3333-4333-8333-333333333333';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const establishmentId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const otherEstablishmentId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const otherCityId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const walletId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';

  const cities: FranchiseeCityDto[] = [
    {
      cityId,
      name: 'Curitiba',
      stateCode: 'PR',
      slug: 'curitiba-pr',
      isActive: true,
    },
  ];

  const commissionItems = [
    {
      id: 'pay_001',
      date: '2026-01-15T12:00:00.000Z',
      establishmentId,
      establishmentName: 'Loja Curitiba',
      billingType: 'PIX' as const,
      transactionAmount: 100,
      rate: 10,
      commissionAmount: 10,
      status: 'SETTLED' as const,
    },
    {
      id: 'pay_002',
      date: '2026-01-10T12:00:00.000Z',
      establishmentId,
      establishmentName: 'Loja Curitiba',
      billingType: 'CREDIT_CARD' as const,
      transactionAmount: 50,
      rate: 10,
      commissionAmount: 5,
      status: 'SETTLED' as const,
    },
  ];

  beforeEach(async () => {
    findByUserId = vi.fn();
    listCitiesByFranchiseeId = vi.fn();
    findById = vi.fn();
    listCommissions = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListFranchiseeCommissionsUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { findByUserId, listCitiesByFranchiseeId },
        },
        {
          provide: EstablishmentRepository,
          useValue: { findById },
        },
        {
          provide: FranchiseeCommissionQueryService,
          useValue: { list: listCommissions },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListFranchiseeCommissionsUseCase);

    findByUserId.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId,
        name: 'Franqueado',
        phone: '41999999999',
        commissionRate: 10,
        isActive: true,
        asaasWalletId: walletId,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    );
    listCitiesByFranchiseeId.mockResolvedValue(cities);
    listCommissions.mockResolvedValue(commissionItems);
  });

  it('returns paginated commissions scoped to franchisee cities', async () => {
    const result = await useCase.execute({
      userId,
      page: 1,
      limit: 1,
      billingType: 'PIX',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.result.data).toHaveLength(1);
      expect(result.result.meta).toEqual({
        total: 2,
        page: 1,
        limit: 1,
        totalPages: 2,
      });
    }

    expect(listCommissions).toHaveBeenCalledWith({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: undefined,
      dateTo: undefined,
      establishmentId: undefined,
      billingType: 'PIX',
    });
  });

  it('returns not found when franchisee profile does not exist', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({ userId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(listCommissions).not.toHaveBeenCalled();
  });

  it('returns forbidden when establishment filter is outside franchisee cities', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: otherEstablishmentId,
        ownerId: '44444444-4444-4444-8444-444444444444',
        cityId: otherCityId,
        name: 'Out of scope',
        slug: 'out-of-scope',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    );

    const result = await useCase.execute({
      userId,
      establishmentId: otherEstablishmentId,
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_SCOPE_FORBIDDEN_REASON,
    });
    expect(listCommissions).not.toHaveBeenCalled();
  });

  it('allows establishment filter inside franchisee cities', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: establishmentId,
        ownerId: '44444444-4444-4444-8444-444444444444',
        cityId,
        name: 'In scope',
        slug: 'in-scope',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    );

    const result = await useCase.execute({
      userId,
      establishmentId,
    });

    expect(result.success).toBe(true);
    expect(listCommissions).toHaveBeenCalledWith(
      expect.objectContaining({ establishmentId }),
    );
  });
});
