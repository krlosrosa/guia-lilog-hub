import { buildCheckoutQuote } from '~/modules/billing/domain/checkout-quote.types';

describe('buildCheckoutQuote', () => {
  it('builds split preview when franchisee wallet is connected', () => {
    const quote = buildCheckoutQuote({
      monthlyPrice: 99.9,
      cityName: 'Bauru',
      stateCode: 'SP',
      franchisee: {
        franchiseeId: '22222222-2222-4222-8222-222222222222',
        franchiseeName: 'Franquia Bauru',
        commissionRate: 10,
        walletId: 'wal_test',
      },
      referenceDate: new Date('2026-08-13T12:00:00.000Z'),
    });

    expect(quote.monthlyPrice).toBe(99.9);
    expect(quote.nextCycleDate).toBe('2026-09-12T12:00:00.000Z');
    expect(quote.split).toEqual({
      franchiseeName: 'Franquia Bauru',
      cityLabel: 'Bauru/SP',
      commissionRate: 10,
      commissionAmount: 9.99,
    });
  });

  it('omits split when franchisee has no wallet', () => {
    const quote = buildCheckoutQuote({
      monthlyPrice: 79.9,
      cityName: 'São Paulo',
      stateCode: 'SP',
      franchisee: {
        franchiseeId: '22222222-2222-4222-8222-222222222222',
        franchiseeName: 'Franquia SP',
        commissionRate: 10,
        walletId: null,
      },
    });

    expect(quote.split).toBeNull();
  });
});
