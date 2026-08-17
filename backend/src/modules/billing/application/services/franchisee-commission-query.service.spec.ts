import { Test } from '@nestjs/testing';

import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type { AsaasPaymentListItem } from '~/modules/billing/application/gateways/providers/asaas.types';
import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import { FranchiseeCommissionSourceRepository } from '~/modules/billing/domain/franchisee-commission-source.port';

describe('FranchiseeCommissionQueryService', () => {
  let service: FranchiseeCommissionQueryService;
  let resolveAttribution: ReturnType<typeof vi.fn>;
  let listPayments: ReturnType<typeof vi.fn>;

  const franchiseeId = '33333333-3333-4333-8333-333333333333';
  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const walletId = 'wal_000000000001';
  const customerId = 'cus_000000000001';
  const establishmentId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  const receivedPayment: AsaasPaymentListItem = {
    id: 'pay_received',
    customerId,
    subscriptionId: 'sub_001',
    checkoutSessionId: null,
    value: 100,
    billingType: 'PIX',
    status: 'RECEIVED',
    paymentDate: '2026-01-15',
    confirmedDate: '2026-01-15',
    clientPaymentDate: null,
    split: [
      {
        walletId,
        percentualValue: 10,
        totalValue: 10,
      },
    ],
  };

  const pendingPayment: AsaasPaymentListItem = {
    id: 'pay_pending',
    customerId,
    subscriptionId: null,
    checkoutSessionId: null,
    value: 50,
    billingType: 'CREDIT_CARD',
    status: 'PENDING',
    paymentDate: null,
    confirmedDate: null,
    clientPaymentDate: null,
    split: [
      {
        walletId,
        percentualValue: 10,
        totalValue: 5,
      },
    ],
  };

  const paymentWithoutFranchiseeSplit: AsaasPaymentListItem = {
    id: 'pay_no_split',
    customerId,
    subscriptionId: null,
    checkoutSessionId: null,
    value: 80,
    billingType: 'PIX',
    status: 'CONFIRMED',
    paymentDate: '2026-01-10',
    confirmedDate: '2026-01-10',
    clientPaymentDate: null,
    split: [
      {
        walletId: 'wal_other',
        percentualValue: 10,
        totalValue: 8,
      },
    ],
  };

  beforeEach(async () => {
    resolveAttribution = vi.fn();
    listPayments = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        FranchiseeCommissionQueryService,
        {
          provide: AsaasProvider,
          useValue: { listPayments },
        },
        {
          provide: FranchiseeCommissionSourceRepository,
          useValue: { resolveAttribution },
        },
      ],
    }).compile();

    service = moduleRef.get(FranchiseeCommissionQueryService);

    listPayments.mockImplementation(async (query) => {
      if (query.status === 'CONFIRMED') {
        return [];
      }

      return [receivedPayment, pendingPayment, paymentWithoutFranchiseeSplit];
    });
    resolveAttribution.mockResolvedValue(
      new Map([
        [
          receivedPayment.id,
          {
            establishmentId,
            establishmentName: 'Loja Curitiba',
            cityId,
          },
        ],
      ]),
    );
  });

  it('returns mapped settled payments with franchisee split values', async () => {
    const items = await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    expect(items).toEqual([
      {
        id: 'pay_received',
        date: '2026-01-15T12:00:00.000Z',
        establishmentId,
        establishmentName: 'Loja Curitiba',
        billingType: 'PIX',
        transactionAmount: 100,
        rate: 10,
        commissionAmount: 10,
        status: 'SETTLED',
      },
    ]);
  });

  it('returns empty list without calling Asaas when walletId is null', async () => {
    const items = await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId: null,
    });

    expect(items).toEqual([]);
    expect(listPayments).not.toHaveBeenCalled();
  });

  it('filters by billingType and establishmentId', async () => {
    listPayments.mockResolvedValue([
      receivedPayment,
      {
        ...receivedPayment,
        id: 'pay_card',
        billingType: 'CREDIT_CARD' as const,
        paymentDate: '2026-01-20',
      },
    ]);
    resolveAttribution.mockResolvedValue(
      new Map([
        [
          receivedPayment.id,
          {
            establishmentId,
            establishmentName: 'Loja Curitiba',
            cityId,
          },
        ],
        [
          'pay_card',
          {
            establishmentId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
            establishmentName: 'Outra loja',
            cityId,
          },
        ],
      ]),
    );

    const items = await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      billingType: 'PIX',
      establishmentId,
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe('pay_received');
    expect(listPayments).toHaveBeenCalledWith(
      expect.objectContaining({ billingType: 'PIX' }),
    );
  });

  it('sorts results by paymentDate descending', async () => {
    listPayments.mockResolvedValue([
      {
        ...receivedPayment,
        id: 'pay_old',
        paymentDate: '2026-01-05',
      },
      {
        ...receivedPayment,
        id: 'pay_new',
        paymentDate: '2026-01-25',
      },
    ]);
    resolveAttribution.mockResolvedValue(
      new Map([
        [
          'pay_old',
          {
            establishmentId,
            establishmentName: 'Loja Curitiba',
            cityId,
          },
        ],
        [
          'pay_new',
          {
            establishmentId,
            establishmentName: 'Loja Curitiba',
            cityId,
          },
        ],
      ]),
    );

    const items = await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    expect(items.map((item) => item.id)).toEqual(['pay_new', 'pay_old']);
  });

  it('uses cache for identical queries within 60 seconds', async () => {
    await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    expect(listPayments).toHaveBeenCalledTimes(2);
  });

  it('includes CONFIRMED payments that only have confirmedDate', async () => {
    const confirmedOnlyDate: AsaasPaymentListItem = {
      id: 'pay_confirmed',
      customerId,
      subscriptionId: 'sub_002',
      checkoutSessionId: 'checkout_002',
      value: 120,
      billingType: 'CREDIT_CARD',
      status: 'CONFIRMED',
      paymentDate: null,
      confirmedDate: '2026-01-18',
      clientPaymentDate: '2026-01-18',
      split: [
        {
          walletId,
          percentualValue: 10,
          totalValue: 12,
        },
      ],
    };

    listPayments.mockImplementation(async (query) => {
      if (query.status === 'CONFIRMED') {
        return [confirmedOnlyDate];
      }

      return [receivedPayment];
    });

    resolveAttribution.mockResolvedValue(
      new Map([
        [
          receivedPayment.id,
          {
            establishmentId,
            establishmentName: 'Loja Curitiba',
            cityId,
          },
        ],
        [
          confirmedOnlyDate.id,
          {
            establishmentId,
            establishmentName: 'Loja Curitiba',
            cityId,
          },
        ],
      ]),
    );

    const items = await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    expect(
      items.find((item) => item.id === 'pay_confirmed')?.status,
    ).toBe('CONFIRMED');
    expect(
      items.find((item) => item.id === 'pay_confirmed')?.date,
    ).toBe('2026-01-18T12:00:00.000Z');
    expect(items.map((item) => item.id)).toEqual(
      expect.arrayContaining(['pay_received', 'pay_confirmed']),
    );
  });

  it('passes subscription and checkout maps to resolveAttribution', async () => {
    listPayments.mockResolvedValue([
      {
        ...receivedPayment,
        checkoutSessionId: 'checkout_001',
      },
    ]);

    await service.list({
      franchiseeId,
      cityIds: [cityId],
      walletId,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    expect(resolveAttribution).toHaveBeenCalledWith(['pay_received'], {
      asaasSubscriptionIdsByPaymentId: new Map([
        [receivedPayment.id, receivedPayment.subscriptionId],
      ]),
      asaasCheckoutSessionIdsByPaymentId: new Map([
        [receivedPayment.id, 'checkout_001'],
      ]),
    });
  });
});
