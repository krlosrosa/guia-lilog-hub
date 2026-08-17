import { describe, expect, it } from 'vitest';

import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutSessionStatus } from '~/modules/billing/domain/checkout-session.types';

const NOW = new Date('2026-08-14T12:00:00.000Z');
const ONE_HOUR_LATER = new Date('2026-08-14T13:00:00.000Z');

function openSession(
  overrides: Partial<Parameters<typeof CheckoutSession.open>[0]> = {},
): CheckoutSession {
  return CheckoutSession.open({
    ownerId: 'owner-1',
    establishmentId: 'establishment-1',
    cityId: 'city-1',
    intent: 'BASE_SUBSCRIPTION',
    amountCents: 19_990,
    expiresAt: ONE_HOUR_LATER,
    ...overrides,
  });
}

function sessionInStatus(status: CheckoutSessionStatus): CheckoutSession {
  return new CheckoutSession({
    ownerId: 'owner-1',
    establishmentId: 'establishment-1',
    cityId: 'city-1',
    intent: 'BASE_SUBSCRIPTION',
    amountCents: 19_990,
    status,
    expiresAt: ONE_HOUR_LATER,
  });
}

describe('CheckoutSession', () => {
  it('opens as PENDING without Asaas identifiers', () => {
    const session = openSession();

    expect(session.status).toBe('PENDING');
    expect(session.asaasCustomerId).toBeNull();
    expect(session.asaasCheckoutId).toBeNull();
    expect(session.checkoutUrl).toBeNull();
    expect(session.fulfilledAt).toBeNull();
    expect(session.isTerminal()).toBe(false);
  });

  it('keeps the amount in cents and exposes decimal only in the DTO', () => {
    const session = openSession({ amountCents: 19_990 });

    expect(session.amount.toCents()).toBe(19_990);
    expect(session.toDto().amount).toBe(199.9);
  });

  it('records the identifiers returned by the checkout creation', () => {
    const session = openSession();

    const result = session.attachAsaasCheckout({
      asaasCheckoutId: 'c31865d6-3b16-4287-b029-557f15c75b9f',
      checkoutUrl:
        'https://sandbox.asaas.com/checkoutSession/show/c31865d6-3b16-4287-b029-557f15c75b9f',
    });

    expect(result.ok).toBe(true);
    expect(session.asaasCheckoutId).toBe(
      'c31865d6-3b16-4287-b029-557f15c75b9f',
    );
    expect(session.checkoutUrl).toContain('/checkoutSession/show/');
  });

  it('refuses to attach identifiers to a terminal session', () => {
    const session = sessionInStatus('CANCELED');

    const result = session.attachAsaasCheckout({
      asaasCheckoutId: 'any',
      checkoutUrl: null,
    });

    expect(result).toEqual({
      ok: false,
      reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL',
    });
    expect(session.asaasCheckoutId).toBeNull();
  });

  describe('happy path', () => {
    it('advances PENDING → PAID → FULFILLED', () => {
      const session = openSession();

      expect(session.markPaid({ asaasPaymentId: 'pay_1' }).ok).toBe(true);
      expect(session.status).toBe('PAID');
      expect(session.asaasPaymentId).toBe('pay_1');

      expect(session.markFulfilled({ asaasSubscriptionId: 'sub_1' }).ok).toBe(
        true,
      );
      expect(session.status).toBe('FULFILLED');
      expect(session.asaasSubscriptionId).toBe('sub_1');
      expect(session.fulfilledAt).not.toBeNull();
      expect(session.isTerminal()).toBe(true);
    });

    it('fulfills straight from PENDING when SUBSCRIPTION_CREATED overtakes CHECKOUT_PAID', () => {
      const session = openSession();

      const result = session.markFulfilled({ asaasSubscriptionId: 'sub_1' });

      expect(result.ok).toBe(true);
      expect(session.status).toBe('FULFILLED');
    });
  });

  describe('idempotency', () => {
    it('treats a repeated markPaid as a no-op', () => {
      const session = openSession();
      session.markPaid({ asaasPaymentId: 'pay_1' });

      const result = session.markPaid({ asaasPaymentId: 'pay_2' });

      expect(result.ok).toBe(true);
      expect(session.status).toBe('PAID');
      expect(session.asaasPaymentId).toBe('pay_1');
    });

    it('treats a repeated markFulfilled as a no-op and preserves fulfilledAt', () => {
      const session = openSession();
      session.markFulfilled({ asaasSubscriptionId: 'sub_1' });
      const firstFulfilledAt = session.fulfilledAt;

      const result = session.markFulfilled({ asaasSubscriptionId: 'sub_2' });

      expect(result.ok).toBe(true);
      expect(session.asaasSubscriptionId).toBe('sub_1');
      expect(session.fulfilledAt).toBe(firstFulfilledAt);
    });

    it('accepts markPaid after fulfillment without regressing the status', () => {
      const session = openSession();
      session.markFulfilled({ asaasSubscriptionId: 'sub_1' });

      const result = session.markPaid({ asaasPaymentId: 'pay_1' });

      expect(result.ok).toBe(true);
      expect(session.status).toBe('FULFILLED');
    });

    const repeatedTerminalTransitions = [
      {
        status: 'CANCELED' as const,
        apply: (session: CheckoutSession) => session.cancel(),
      },
      {
        status: 'EXPIRED' as const,
        apply: (session: CheckoutSession) => session.expire(),
      },
      {
        status: 'FAILED' as const,
        apply: (session: CheckoutSession) => session.fail('any'),
      },
    ];

    it.each(repeatedTerminalTransitions)(
      'treats a repeated $status transition as a no-op',
      ({ status, apply }) => {
        const session = sessionInStatus(status);

        expect(apply(session).ok).toBe(true);
        expect(session.status).toBe(status);
      },
    );
  });

  describe('invalid transitions', () => {
    it.each(['CANCELED', 'EXPIRED', 'FAILED'] as const)(
      'rejects markPaid from %s',
      (status) => {
        const session = sessionInStatus(status);

        expect(session.markPaid()).toEqual({
          ok: false,
          reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL',
        });
        expect(session.status).toBe(status);
      },
    );

    it.each(['CANCELED', 'EXPIRED', 'FAILED'] as const)(
      'rejects markFulfilled from %s',
      (status) => {
        const session = sessionInStatus(status);

        expect(session.markFulfilled({})).toEqual({
          ok: false,
          reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL',
        });
        expect(session.status).toBe(status);
      },
    );

    it('rejects expire on a PAID session because the money arrived in time', () => {
      const session = openSession();
      session.markPaid();

      expect(session.expire()).toEqual({
        ok: false,
        reason: 'CHECKOUT_SESSION_INVALID_TRANSITION',
      });
      expect(session.status).toBe('PAID');
    });

    it('rejects cancel after fulfillment', () => {
      const session = openSession();
      session.markFulfilled({ asaasSubscriptionId: 'sub_1' });

      expect(session.cancel()).toEqual({
        ok: false,
        reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL',
      });
      expect(session.status).toBe('FULFILLED');
    });
  });

  describe('cancel, expire and fail', () => {
    it('cancels an open session', () => {
      const session = openSession();

      expect(session.cancel().ok).toBe(true);
      expect(session.status).toBe('CANCELED');
      expect(session.isTerminal()).toBe(true);
    });

    it('cancels a paid session, covering the substitution flow rollback', () => {
      const session = openSession();
      session.markPaid();

      expect(session.cancel().ok).toBe(true);
      expect(session.status).toBe('CANCELED');
    });

    it('expires a pending session', () => {
      const session = openSession();

      expect(session.expire().ok).toBe(true);
      expect(session.status).toBe('EXPIRED');
    });

    it('stores the failure reason', () => {
      const session = openSession();

      expect(session.fail('CHECKOUT_CARD_DECLINED').ok).toBe(true);
      expect(session.status).toBe('FAILED');
      expect(session.failureReason).toBe('CHECKOUT_CARD_DECLINED');
    });
  });

  describe('expiry', () => {
    it('is not expired before the deadline', () => {
      const session = openSession();

      expect(session.isExpiredAt(NOW)).toBe(false);
    });

    it('is expired exactly at the deadline', () => {
      const session = openSession();

      expect(session.isExpiredAt(ONE_HOUR_LATER)).toBe(true);
    });
  });

  describe('payer customer learned from the webhook', () => {
    it('records the customer the hosted page created', () => {
      const session = openSession();

      session.recordPayerCustomer('cus_000000000001');

      expect(session.asaasCustomerId).toBe('cus_000000000001');
    });

    it('keeps the first customer on a redelivered event', () => {
      const session = openSession();
      session.recordPayerCustomer('cus_000000000001');

      session.recordPayerCustomer('cus_000000000002');

      expect(session.asaasCustomerId).toBe('cus_000000000001');
    });
  });

  describe('intents without catalog item', () => {
    it.each(['BASE_SUBSCRIPTION', 'PAYMENT_METHOD_CHANGE'] as const)(
      'keeps catalogItemId null for %s',
      (intent) => {
        const session = openSession({ intent });

        expect(session.catalogItemId).toBeNull();
      },
    );

    it('carries replacesSubscriptionId on a payment method change', () => {
      const session = openSession({
        intent: 'PAYMENT_METHOD_CHANGE',
        replacesSubscriptionId: 'subscription-1',
      });

      expect(session.replacesSubscriptionId).toBe('subscription-1');
    });
  });
});
