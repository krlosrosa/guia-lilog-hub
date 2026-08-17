import {
  extractEffectiveCommission,
  extractFranchiseeSplitFromPayment,
  paymentSplitsMatch,
} from '~/modules/billing/domain/services/commission-split.service';

describe('commission-split.service', () => {
  const franchisee = {
    franchiseeId: '22222222-2222-4222-8222-222222222222',
    franchiseeName: 'Franquia Teste',
    commissionRate: 20,
    walletId: 'wal_000000000001',
  };

  it('extracts franchisee split from payment without fallback rate', () => {
    expect(
      extractFranchiseeSplitFromPayment(
        [{ walletId: 'wal_000000000001', percentualValue: 10, totalValue: 9.99 }],
        'wal_000000000001',
      ),
    ).toEqual({ percentualValue: 10, totalValue: 9.99 });

    expect(
      extractFranchiseeSplitFromPayment(
        [{ walletId: 'wal_other', percentualValue: 10, totalValue: 9.99 }],
        'wal_000000000001',
      ),
    ).toBeNull();

    expect(
      extractFranchiseeSplitFromPayment(
        [{ walletId: 'wal_000000000001', percentualValue: 10 }],
        'wal_000000000001',
      ),
    ).toBeNull();
  });

  it('extracts commission from effective webhook split values', () => {
    const values = extractEffectiveCommission({
      payment: {
        id: 'pay_001',
        value: 99.9,
        split: [
          {
            walletId: 'wal_000000000001',
            percentualValue: 20,
            totalValue: 19.98,
          },
        ],
      },
      franchisee,
      invoiceId: '11111111-1111-4111-8111-111111111111',
      establishmentId: '33333333-3333-4333-8333-333333333333',
      cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });

    expect(values).toEqual({
      invoiceId: '11111111-1111-4111-8111-111111111111',
      franchiseeId: franchisee.franchiseeId,
      establishmentId: '33333333-3333-4333-8333-333333333333',
      cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      rate: 20,
      baseAmount: 99.9,
      amount: 19.98,
    });
  });

  it('returns null when franchisee has no wallet', () => {
    expect(
      extractEffectiveCommission({
        payment: {
          id: 'pay_001',
          value: 99.9,
          split: [
            {
              walletId: 'wal_000000000001',
              percentualValue: 20,
              totalValue: 19.98,
            },
          ],
        },
        franchisee: { ...franchisee, walletId: null },
        invoiceId: '11111111-1111-4111-8111-111111111111',
        establishmentId: '33333333-3333-4333-8333-333333333333',
        cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      }),
    ).toBeNull();
  });

  it('derives commission from franchisee rate when payment split is missing', () => {
    const values = extractEffectiveCommission({
      payment: {
        id: 'pay_001',
        value: 99.9,
        split: null,
      },
      franchisee,
      invoiceId: '11111111-1111-4111-8111-111111111111',
      establishmentId: '33333333-3333-4333-8333-333333333333',
      cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });

    expect(values).toEqual({
      invoiceId: '11111111-1111-4111-8111-111111111111',
      franchiseeId: franchisee.franchiseeId,
      establishmentId: '33333333-3333-4333-8333-333333333333',
      cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      rate: 20,
      baseAmount: 99.9,
      amount: 19.98,
    });
  });

  it('derives commission from franchisee rate when split list is empty', () => {
    const values = extractEffectiveCommission({
      payment: {
        id: 'pay_001',
        value: 49.9,
        split: [],
      },
      franchisee,
      invoiceId: '11111111-1111-4111-8111-111111111111',
      establishmentId: '33333333-3333-4333-8333-333333333333',
      cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });

    expect(values?.amount).toBe(9.98);
    expect(values?.rate).toBe(20);
  });

  it('detects split mismatch between payment and expected template', () => {
    expect(
      paymentSplitsMatch(
        [{ walletId: 'wal_old', percentualValue: 10 }],
        [{ walletId: 'wal_new', percentualValue: 20 }],
      ),
    ).toBe(false);

    expect(
      paymentSplitsMatch(
        [{ walletId: 'wal_new', percentualValue: 20 }],
        [{ walletId: 'wal_new', percentualValue: 20 }],
      ),
    ).toBe(true);

    expect(paymentSplitsMatch(undefined, undefined)).toBe(true);
  });
});
