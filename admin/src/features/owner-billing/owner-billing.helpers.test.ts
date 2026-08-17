import {
  canShowSubscribeCta,
  formatPaymentMethodLabel,
  toAnalyticsSubscriptionStatus,
} from '~/features/owner-billing/owner-billing.helpers';

describe('owner-billing.helpers', () => {
  it('maps billing status to analytics subscription_status', () => {
    expect(toAnalyticsSubscriptionStatus('TRIAL')).toBe('trial');
    expect(toAnalyticsSubscriptionStatus('AWAITING_PRICING')).toBe(
      'awaiting_pricing',
    );
  });

  it('allows subscribe CTA only for TRIAL', () => {
    expect(
      canShowSubscribeCta({
        establishmentId: 'est-1',
        status: 'TRIAL',
        trialDaysRemaining: 3,
        paidUntil: null,
        nextDueDate: null,
        graceEndsAt: null,
        isVitrineEligible: true,
        paymentMethod: {
          billingType: null,
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [],
        servicePurchases: [],
      }),
    ).toBe(true);

    expect(
      canShowSubscribeCta({
        establishmentId: 'est-1',
        status: 'AWAITING_PRICING',
        trialDaysRemaining: null,
        paidUntil: null,
        nextDueDate: null,
        graceEndsAt: null,
        isVitrineEligible: true,
        paymentMethod: {
          billingType: null,
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [],
        servicePurchases: [],
      }),
    ).toBe(false);
  });

  it('formats credit card without brand or last4 as generic label', () => {
    expect(
      formatPaymentMethodLabel({
        establishmentId: 'est-1',
        status: 'ACTIVE',
        trialDaysRemaining: null,
        paidUntil: null,
        nextDueDate: '2026-09-05T00:00:00.000Z',
        graceEndsAt: null,
        isVitrineEligible: true,
        paymentMethod: {
          billingType: 'CREDIT_CARD',
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [],
        servicePurchases: [],
      }),
    ).toBe('Cartão de crédito');
  });
});
