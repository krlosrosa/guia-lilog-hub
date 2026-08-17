import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CheckoutPaidWebhookEvent } from '~/modules/billing/application/acl/checkout-session.acl';
import type { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { CheckoutPaidHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/checkout-paid.handler';
import type { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';

const ASAAS_CHECKOUT_ID = '2bd251f0-09b2-44ff-8a0c-a5cb29e5bbda';
const EXPIRES_AT = new Date('2026-08-14T13:00:00.000Z');

function pendingSession(): CheckoutSession {
  const session = CheckoutSession.open({
    ownerId: 'owner-1',
    establishmentId: 'establishment-1',
    cityId: 'city-1',
    intent: 'BASE_SUBSCRIPTION',
    amountCents: 9_990,
    expiresAt: EXPIRES_AT,
  });

  session.attachAsaasCheckout({
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    checkoutUrl: `https://sandbox.asaas.com/checkoutSession/show/${ASAAS_CHECKOUT_ID}`,
  });

  return session;
}

const paidEvent: CheckoutPaidWebhookEvent = {
  eventType: 'CHECKOUT_PAID',
  asaasEventId: 'evt_paid_001',
  asaasCheckoutId: ASAAS_CHECKOUT_ID,
  asaasCheckoutStatus: 'PAID',
  externalReference: null,
  asaasCustomerId: 'cus_000000018936',
};

describe('CheckoutPaidHandler', () => {
  let repository: {
    findByAsaasCheckoutId: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let syncUseCase: { executeSafely: ReturnType<typeof vi.fn> };
  let handler: CheckoutPaidHandler;

  beforeEach(() => {
    repository = {
      findByAsaasCheckoutId: vi.fn(),
      findById: vi.fn(),
      save: vi.fn(),
    };
    syncUseCase = {
      executeSafely: vi.fn().mockResolvedValue(undefined),
    };
    handler = new CheckoutPaidHandler(
      repository as unknown as CheckoutSessionRepository,
      syncUseCase as unknown as SyncEstablishmentBillingEligibilityUseCase,
    );
  });

  it('marks the session as PAID from the checkout id', async () => {
    const session = pendingSession();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await handler.handle(paidEvent);

    expect(repository.findByAsaasCheckoutId).toHaveBeenCalledWith(
      ASAAS_CHECKOUT_ID,
    );
    expect(session.status).toBe('PAID');
    expect(repository.save).toHaveBeenCalledWith(session);
    expect(syncUseCase.executeSafely).toHaveBeenCalledWith({
      establishmentIds: ['establishment-1'],
      source: 'WEBHOOK',
    });
  });

  it('records the payer customer id as audit trail', async () => {
    const session = pendingSession();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await handler.handle(paidEvent);

    expect(session.asaasCustomerId).toBe('cus_000000018936');
  });

  it('leaves the payer customer null when the payload omits it', async () => {
    const session = pendingSession();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await handler.handle({ ...paidEvent, asaasCustomerId: null });

    expect(session.asaasCustomerId).toBeNull();
    expect(session.status).toBe('PAID');
  });

  it('keeps the session PAID when the same event is redelivered', async () => {
    const session = pendingSession();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await handler.handle(paidEvent);
    await handler.handle(paidEvent);

    expect(session.status).toBe('PAID');
    expect(session.fulfilledAt).toBeNull();
  });

  it('ignores an unknown checkout id without failing the job', async () => {
    repository.findByAsaasCheckoutId.mockResolvedValue(null);

    await expect(handler.handle(paidEvent)).resolves.toBeUndefined();

    expect(repository.save).not.toHaveBeenCalled();
    expect(syncUseCase.executeSafely).not.toHaveBeenCalled();
  });

  /**
   * The session is persisted PENDING before the Asaas call and its checkout id
   * only afterwards, so a crash in between leaves a payable checkout that the
   * primary anchor cannot match. Dropping it would mean money received and never
   * provisioned.
   */
  describe('recovery when the checkout id was never persisted', () => {
    it('falls back to externalReference and marks the session PAID', async () => {
      const session = CheckoutSession.open({
        ownerId: 'owner-1',
        establishmentId: 'establishment-1',
        cityId: 'city-1',
        intent: 'BASE_SUBSCRIPTION',
        amountCents: 9_990,
        expiresAt: EXPIRES_AT,
      });
      repository.findByAsaasCheckoutId.mockResolvedValue(null);
      repository.findById.mockResolvedValue(session);

      await handler.handle({ ...paidEvent, externalReference: session.id });

      expect(repository.findById).toHaveBeenCalledWith(session.id);
      expect(session.status).toBe('PAID');
      expect(repository.save).toHaveBeenCalledWith(session);
    });

    it('writes back the missing checkout id so later events match directly', async () => {
      const session = CheckoutSession.open({
        ownerId: 'owner-1',
        establishmentId: 'establishment-1',
        cityId: 'city-1',
        intent: 'BASE_SUBSCRIPTION',
        amountCents: 9_990,
        expiresAt: EXPIRES_AT,
      });
      repository.findByAsaasCheckoutId.mockResolvedValue(null);
      repository.findById.mockResolvedValue(session);

      await handler.handle({ ...paidEvent, externalReference: session.id });

      expect(session.asaasCheckoutId).toBe(ASAAS_CHECKOUT_ID);
    });

    it('never queries by a reference that is not shaped like our own id', async () => {
      repository.findByAsaasCheckoutId.mockResolvedValue(null);

      await handler.handle({
        ...paidEvent,
        externalReference: 'not-a-uuid; drop table',
      });

      expect(repository.findById).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('gives up when the reference matches no session', async () => {
      repository.findByAsaasCheckoutId.mockResolvedValue(null);
      repository.findById.mockResolvedValue(null);

      await expect(
        handler.handle({
          ...paidEvent,
          externalReference: 'b3f1c2d4-5e6a-4b7c-8d9e-0f1a2b3c4d5e',
        }),
      ).resolves.toBeUndefined();

      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  it('does not resurrect a session already in a terminal status', async () => {
    const session = pendingSession();
    session.expire();
    repository.findByAsaasCheckoutId.mockResolvedValue(session);

    await expect(handler.handle(paidEvent)).resolves.toBeUndefined();

    expect(session.status).toBe('EXPIRED');
    expect(repository.save).not.toHaveBeenCalled();
    expect(syncUseCase.executeSafely).not.toHaveBeenCalled();
  });
});
