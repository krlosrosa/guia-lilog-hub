import { Commission } from '~/modules/billing/domain/commission.entity';

describe('Commission', () => {
  const values = {
    invoiceId: '11111111-1111-4111-8111-111111111111',
    franchiseeId: '22222222-2222-4222-8222-222222222222',
    establishmentId: '33333333-3333-4333-8333-333333333333',
    cityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    rate: 20,
    baseAmount: 99.9,
    amount: 19.98,
  };

  it('creates pending commission from effective payload values', () => {
    const commission = Commission.createPending(values);

    expect(commission.status).toBe('PENDING');
    expect(commission.rate).toBe(20);
    expect(commission.baseAmount.toDecimalBrl()).toBe(99.9);
    expect(commission.amount.toDecimalBrl()).toBe(19.98);
  });

  it('transitions pending commission to settled', () => {
    const commission = Commission.createPending(values);

    commission.markSettled();

    expect(commission.status).toBe('SETTLED');
  });

  it('transitions commission to reversed idempotently', () => {
    const commission = Commission.createSettled(values);

    commission.markReversed();
    commission.markReversed();

    expect(commission.status).toBe('REVERSED');
  });
});
