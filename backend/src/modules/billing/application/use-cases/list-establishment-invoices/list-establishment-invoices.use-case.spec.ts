import { Test } from '@nestjs/testing';

import { ListEstablishmentInvoicesUseCase } from '~/modules/billing/application/use-cases/list-establishment-invoices/list-establishment-invoices.use-case';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('ListEstablishmentInvoicesUseCase', () => {
  let useCase: ListEstablishmentInvoicesUseCase;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let listByEstablishment: ReturnType<typeof vi.fn>;

  const ownerId = '22222222-2222-4222-8222-222222222222';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const establishmentId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  beforeEach(async () => {
    resolveForOwner = vi.fn();
    listByEstablishment = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListEstablishmentInvoicesUseCase,
        {
          provide: EstablishmentsFacade,
          useValue: { resolveForOwner },
        },
        {
          provide: InvoiceRepository,
          useValue: { listByEstablishment },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListEstablishmentInvoicesUseCase);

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

    listByEstablishment.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      summary: {
        paidTotalLast12Months: 0,
        paidCountLast12Months: 0,
        openTotal: 0,
        openCount: 0,
        nextScheduledDueDate: null,
        nextScheduledAmount: null,
      },
    });
  });

  it('returns paginated invoices from local repository without calling Asaas', async () => {
    const result = await useCase.execute({
      ownerId,
      cityId,
      establishmentId,
      page: 2,
      limit: 10,
      status: 'OPEN',
    });

    expect(result.success).toBe(true);
    expect(listByEstablishment).toHaveBeenCalledWith({
      establishmentId,
      page: 2,
      limit: 10,
      status: 'OPEN',
      dueDateFrom: undefined,
      dueDateTo: undefined,
      sortBy: undefined,
      sortOrder: undefined,
    });
  });

  it('returns not found when establishment does not exist for owner', async () => {
    resolveForOwner.mockResolvedValue({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });

    const result = await useCase.execute({ ownerId, cityId, establishmentId });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
    expect(listByEstablishment).not.toHaveBeenCalled();
  });

  it('returns forbidden when establishment belongs to another owner', async () => {
    resolveForOwner.mockResolvedValue({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });

    const result = await useCase.execute({ ownerId, cityId, establishmentId });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });
  });
});
