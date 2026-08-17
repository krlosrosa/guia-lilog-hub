import { Test } from '@nestjs/testing';

import { BillingFacade } from '~/modules/billing/application/facades/billing.facade';
import { ListFranchiseeClientsUseCase } from '~/modules/billing/application/use-cases/list-franchisee-clients/list-franchisee-clients.use-case';
import { FranchiseeClientQueryRepository } from '~/modules/billing/domain/franchisee-client-query.port';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import {
  FranchiseeRepository,
  type FranchiseeCityDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('ListFranchiseeClientsUseCase', () => {
  let useCase: ListFranchiseeClientsUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;
  let listByCities: ReturnType<typeof vi.fn>;
  let getBillingStatus: ReturnType<typeof vi.fn>;

  const userId = '22222222-2222-4222-8222-222222222222';
  const franchiseeId = '33333333-3333-4333-8333-333333333333';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const establishmentId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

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
    listByCities = vi.fn();
    getBillingStatus = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListFranchiseeClientsUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { findByUserId, listCitiesByFranchiseeId },
        },
        {
          provide: EstablishmentRepository,
          useValue: { findById: vi.fn() },
        },
        {
          provide: FranchiseeClientQueryRepository,
          useValue: { listByCities },
        },
        {
          provide: BillingFacade,
          useValue: { getBillingStatus },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListFranchiseeClientsUseCase);

    findByUserId.mockResolvedValue(
      new Franchisee({
        id: franchiseeId,
        userId,
        name: 'Franqueado',
        phone: '41999999999',
        commissionRate: 10,
        isActive: true,
        asaasWalletId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    );
    listCitiesByFranchiseeId.mockResolvedValue(cities);
    listByCities.mockResolvedValue({
      data: [
        {
          establishmentId,
          establishmentName: 'Loja A',
          ownerName: 'Owner A',
          ownerPhone: '41988887777',
          billingStatus: 'TRIAL',
          contractedModules: [],
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    getBillingStatus.mockResolvedValue(
      new Map([
        [
          establishmentId,
          {
            establishmentId,
            status: 'ACTIVE',
            trialDaysRemaining: null,
            paidUntil: '2026-02-01',
            nextDueDate: '2026-02-01',
            graceEndsAt: null,
            isVitrineEligible: true,
          },
        ],
      ]),
    );
  });

  it('enriches clients with batch billing status and never exposes card data', async () => {
    const result = await useCase.execute({ userId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.result.data[0]).toMatchObject({
        establishmentName: 'Loja A',
        ownerName: 'Owner A',
        ownerPhone: '41988887777',
        billingStatus: 'ACTIVE',
      });
      expect(result.result.data[0]).not.toHaveProperty('cardBrand');
      expect(result.result.data[0]).not.toHaveProperty('cardLast4');
    }

    expect(getBillingStatus).toHaveBeenCalledWith([establishmentId]);
  });

  it('returns not found when franchisee profile does not exist', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({ userId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(listByCities).not.toHaveBeenCalled();
  });
});
