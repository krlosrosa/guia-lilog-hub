import { Subscription } from '~/modules/billing/domain/subscription.entity';

describe('Subscription entity transitions', () => {
  it('creates active base subscription from checkout', () => {
    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_000000000001',
      nextDueDate: new Date('2026-09-13T00:00:00.000Z'),
      cardBrand: 'VISA',
      cardLast4: '4242',
    });

    expect(subscription.kind).toBe('BASE');
    expect(subscription.status).toBe('ACTIVE');
    expect(subscription.contractedPrice.toDecimalBrl()).toBe(99.9);
  });

  it('cancels subscription preserving paid_until', () => {
    const paidUntil = new Date('2026-10-13T00:00:00.000Z');
    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_000000000002',
      nextDueDate: paidUntil,
    });

    subscription.cancel(paidUntil);

    expect(subscription.status).toBe('CANCELED');
    expect(subscription.paidUntil).toEqual(paidUntil);
    expect(subscription.canceledAt).toBeInstanceOf(Date);
  });

  it('updates payment method without changing lifecycle status', () => {
    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_000000000003',
      nextDueDate: new Date('2026-09-13T00:00:00.000Z'),
    });

    subscription.updatePaymentMethod({
      billingType: 'CREDIT_CARD',
      cardBrand: 'MASTERCARD',
      cardLast4: '1111',
    });

    expect(subscription.status).toBe('ACTIVE');
    expect(subscription.billingType).toBe('CREDIT_CARD');
    expect(subscription.cardBrand).toBe('MASTERCARD');
    expect(subscription.cardLast4).toBe('1111');
  });
});
