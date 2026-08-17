import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CheckoutLifecycleWebhookEvent } from '~/modules/billing/application/acl/checkout-session.acl';
import type { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { CheckoutLifecycleHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/checkout-lifecycle.handler';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';

const ASAAS_CHECKOUT_ID = 'b187a0e4-5aa3-4789-8e15-442f90b7c593';
const EXPIRES_AT = new Date('2026-08-14T13:00:00.000Z');

function pendingSession(): CheckoutSession {
  const session = CheckoutSession.open({
    ownerId: 'owner-1',
    establishmentId: 'establishment-1',
    cityId: 'city-1',
    intent: 'SERVICE',
    amountCents: 4_990,
    expiresAt: EXPIRES_AT,
  });

  session.attachAsaasCheckout({
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    checkoutUrl: null,
  });

  return session;
}

function lifecycleEvent(
  eventType: CheckoutLifecycleWebhookEvent['eventType'],
): CheckoutLifecycleWebhookEvent {
  return {
    eventType,
    asaasEventId: `evt_${eventType.toLowerCase()}`,
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    asaasCheckoutStatus: eventType === 'CHECKOUT_CANCELED' ? 'CANCELED' : 'EXPIRED',
    externalReference: null,
    asaasCustomerId: null,
  };
}

describe('CheckoutLifecycleHandler', () => {
  let repository: {
    findByAsaasCheckoutId: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let handler: CheckoutLifecycleHandler;

  beforeEach(() => {
    repository = {
      findByAsaasCheckoutId: vi.fn(),
      findById: vi.fn(),
      save: vi.fn(),
    };
    handler = new CheckoutLifecycleHandler(
      repository as unknown as CheckoutSessionRepository,
    );
  });

  it.each([
    ['CHECKOUT_CANCELED', 'CANCELED'],
    ['CHECKOUT_EXPIRED', 'EXPIRED'],
  ] as const)('moves the session to %s → %s', async (eventType, status) => {
    const session = pendingSession();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await handler.handle(lifecycleEvent(eventType));

    expect(session.status).toBe(status);
    expect(session.isTerminal()).toBe(true);
    expect(repository.save).toHaveBeenCalledWith(session);
  });

  it('stays terminal when the same event is redelivered', async () => {
    const session = pendingSession();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await handler.handle(lifecycleEvent('CHECKOUT_CANCELED'));
    await handler.handle(lifecycleEvent('CHECKOUT_CANCELED'));

    expect(session.status).toBe('CANCELED');
    expect(repository.save).toHaveBeenCalledTimes(2);
  });

  it('refuses to expire a session that was already paid', async () => {
    const session = pendingSession();
    session.markPaid();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await expect(
      handler.handle(lifecycleEvent('CHECKOUT_EXPIRED')),
    ).resolves.toBeUndefined();

    expect(session.status).toBe('PAID');
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('ignores an unknown checkout id without failing the job', async () => {
    repository.findByAsaasCheckoutId.mockResolvedValue(null);

    await expect(
      handler.handle(lifecycleEvent('CHECKOUT_EXPIRED')),
    ).resolves.toBeUndefined();

    expect(repository.save).not.toHaveBeenCalled();
  });
});
