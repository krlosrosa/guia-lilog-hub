import { Test } from '@nestjs/testing';

import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import { GetFranchiseeCommissionsSummaryUseCase } from '~/modules/billing/application/use-cases/get-franchisee-commissions-summary/get-franchisee-commissions-summary.use-case';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import {
  FranchiseeRepository,
  type FranchiseeCityDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('GetFranchiseeCommissionsSummaryUseCase', () => {
  let useCase: GetFranchiseeCommissionsSummaryUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let findById: ReturnType<typeof vi.fn>;
  let listCommissions: ReturnType<typeof vi.fn>;

  const userId = '22222222-2222-4222-8222-222222222222';
  const franchiseeId = '33333333-3333-4333-8333-333333333333';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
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

  beforeEach(async () => {
    findByUserId = vi.fn();
    listCitiesByFranchiseeId = vi.fn();
    findById = vi.fn();
    listCommissions = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetFranchiseeCommissionsSummaryUseCase,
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

    useCase = moduleRef.get(GetFranchiseeCommissionsSummaryUseCase);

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
    listCommissions.mockResolvedValue([
      {
        id: 'pay_001',
        date: '2026-01-15T12:00:00.000Z',
        establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        establishmentName: 'Loja A',
        billingType: 'PIX',
        transactionAmount: 100,
        rate: 10,
        commissionAmount: 100,
        status: 'SETTLED',
      },
      {
        id: 'pay_002',
        date: '2026-01-10T12:00:00.000Z',
        establishmentId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        establishmentName: 'Loja B',
        billingType: 'PIX',
        transactionAmount: 50,
        rate: 10,
        commissionAmount: 50,
        status: 'CONFIRMED',
      },
    ]);
  });

  it('returns summary aggregated from the query service list', async () => {
    const result = await useCase.execute({
      userId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.summary).toEqual({
        commissionedRevenue: 150,
        receivedRevenue: 100,
        confirmedRevenue: 50,
        payingClientsCount: 2,
      });
    }

    expect(listCommissions).toHaveBeenCalledWith({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      establishmentId: undefined,
      billingType: undefined,
    });
  });

  it('returns forbidden when scoped establishment is outside franchisee cities', async () => {
    findById.mockResolvedValue(
      new Establishment({
        id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        ownerId: '44444444-4444-4444-8444-444444444444',
        cityId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        name: 'Out of scope',
        slug: 'out-of-scope',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    );

    const result = await useCase.execute({
      userId,
      establishmentId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_SCOPE_FORBIDDEN_REASON,
    });
  });
});
