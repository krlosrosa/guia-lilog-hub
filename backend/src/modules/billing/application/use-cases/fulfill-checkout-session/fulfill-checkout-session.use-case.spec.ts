import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import type { IFulfillCheckoutSessionUseCaseRequestDto } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.interface';
import { FulfillCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.use-case';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutIntent } from '~/modules/billing/domain/checkout-session.types';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import type {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';

const ASAAS_CHECKOUT_ID = '5d04706d-8236-4f3a-96fa-ac4d75ae5a59';
const ASAAS_SUBSCRIPTION_ID = 'sub_66zib28oy2js16v6';
const ASAAS_PAYMENT_ID = 'pay_pmleucuf86ogm7c1';
const ESTABLISHMENT_ID = 'establishment-1';
const CATALOG_ITEM_ID = 'catalog-item-1';
const REPLACED_SUBSCRIPTION_ID = 'replaced-sub-1';
const REPLACED_ASAAS_SUBSCRIPTION_ID = 'sub_replaced_old';
const NEXT_DUE_DATE = new Date('2026-10-15T00:00:00.000Z');

const INTENTS_WITH_CATALOG_ITEM: readonly CheckoutIntent[] = [
  'MODULE',
  'SERVICE',
];

function defaultCatalogItemId(intent: CheckoutIntent): string | null {
  return INTENTS_WITH_CATALOG_ITEM.includes(intent) ? CATALOG_ITEM_ID : null;
}

function sessionFor(
  intent: CheckoutIntent,
  overrides: {
    catalogItemId?: string | null;
    replacesSubscriptionId?: string | null;
  } = {},
): CheckoutSession {
  const session = CheckoutSession.open({
    ownerId: 'owner-1',
    establishmentId: ESTABLISHMENT_ID,
    cityId: 'city-1',
    intent,
    amountCents: 9_990,
    catalogItemId:
      overrides.catalogItemId === undefined
        ? defaultCatalogItemId(intent)
        : overrides.catalogItemId,
    replacesSubscriptionId: overrides.replacesSubscriptionId ?? null,
    expiresAt: new Date('2026-08-14T13:00:00.000Z'),
  });

  session.attachAsaasCheckout({
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    checkoutUrl: null,
  });

  return session;
}

function subscriptionRequest(
  overrides: Partial<IFulfillCheckoutSessionUseCaseRequestDto> = {},
): IFulfillCheckoutSessionUseCaseRequestDto {
  return {
    trigger: 'SUBSCRIPTION_CREATED',
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
    asaasPaymentId: null,
    asaasCustomerId: 'cus_000008693695',
    billingType: 'CREDIT_CARD',
    nextDueDate: NEXT_DUE_DATE,
    card: { brand: 'MASTERCARD', last4: '4444' },
    ...overrides,
  };
}

function paymentRequest(
  overrides: Partial<IFulfillCheckoutSessionUseCaseRequestDto> = {},
): IFulfillCheckoutSessionUseCaseRequestDto {
  return {
    trigger: 'PAYMENT_CREATED',
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    asaasSubscriptionId: null,
    asaasPaymentId: ASAAS_PAYMENT_ID,
    asaasCustomerId: 'cus_000008693695',
    billingType: 'PIX',
    nextDueDate: null,
    card: { brand: null, last4: null },
    ...overrides,
  };
}

describe('FulfillCheckoutSessionUseCase', () => {
  let checkoutSessionRepository: {
    findByAsaasCheckoutId: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let subscriptionRepository: {
    findByAsaasSubscriptionId: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let servicePurchaseRepository: {
    findByAsaasPaymentId: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let asaasProvider: {
    cancelSubscription: ReturnType<typeof vi.fn>;
  };
  let subscriptionSplitReconciler: {
    reconcile: ReturnType<typeof vi.fn>;
  };
  let useCase: FulfillCheckoutSessionUseCase;

  function activeBaseSubscription(): Subscription {
    return new Subscription({
      id: REPLACED_SUBSCRIPTION_ID,
      establishmentId: ESTABLISHMENT_ID,
      kind: 'BASE',
      status: 'ACTIVE',
      billingType: 'PIX',
      contractedPriceCents: 9_990,
      asaasSubscriptionId: REPLACED_ASAAS_SUBSCRIPTION_ID,
      nextDueDate: NEXT_DUE_DATE,
    });
  }

  beforeEach(() => {
    checkoutSessionRepository = {
      findByAsaasCheckoutId: vi.fn(),
      findById: vi.fn(),
      save: vi.fn(),
    };
    subscriptionRepository = {
      findByAsaasSubscriptionId: vi.fn().mockResolvedValue(null),
      findById: vi.fn(),
      save: vi.fn(),
    };
    servicePurchaseRepository = {
      findByAsaasPaymentId: vi.fn().mockResolvedValue(null),
      save: vi.fn(),
    };
    asaasProvider = {
      cancelSubscription: vi.fn().mockResolvedValue(undefined),
    };
    subscriptionSplitReconciler = {
      reconcile: vi.fn().mockResolvedValue(undefined),
    };
    useCase = new FulfillCheckoutSessionUseCase(
      checkoutSessionRepository as unknown as CheckoutSessionRepository,
      subscriptionRepository as unknown as SubscriptionRepository,
      servicePurchaseRepository as unknown as ServicePurchaseRepository,
      asaasProvider as never,
      subscriptionSplitReconciler as never,
    );
  });

  describe('BASE_SUBSCRIPTION', () => {
    it('creates the base subscription and closes the session', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(subscriptionRequest());

      const saved = subscriptionRepository.save.mock
        .calls[0][0] as Subscription;
      expect(saved.kind).toBe('BASE');
      expect(saved.establishmentId).toBe(ESTABLISHMENT_ID);
      expect(saved.asaasSubscriptionId).toBe(ASAAS_SUBSCRIPTION_ID);
      expect(saved.nextDueDate).toEqual(NEXT_DUE_DATE);
      expect(output).toMatchObject({
        success: true,
        result: { subscriptionId: saved.id, alreadyFulfilled: false },
      });
    });

    it('marks the session FULFILLED with the Asaas identifiers', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(
        subscriptionRequest({ asaasPaymentId: ASAAS_PAYMENT_ID }),
      );

      expect(session.status).toBe('FULFILLED');
      expect(session.asaasSubscriptionId).toBe(ASAAS_SUBSCRIPTION_ID);
      expect(session.asaasPaymentId).toBe(ASAAS_PAYMENT_ID);
      expect(session.fulfilledAt).not.toBeNull();
      expect(checkoutSessionRepository.save).toHaveBeenCalledWith(session);
    });

    /** Bandeira e final vêm do webhook — medido em 14/08/2026. */
    it('stores the card fingerprint reported by the webhook', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      const saved = subscriptionRepository.save.mock
        .calls[0][0] as Subscription;
      expect(saved.cardBrand).toBe('MASTERCARD');
      expect(saved.cardLast4).toBe('4444');
    });

    /**
     * Dinheiro é resolvido no servidor: o preço é o congelado na sessão, nunca
     * o `value` que veio de fora.
     */
    it('prices the subscription from the session, not from the payload', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      const saved = subscriptionRepository.save.mock
        .calls[0][0] as Subscription;
      expect(saved.contractedPrice.toCents()).toBe(9_990);
    });

    /**
     * `CHECKOUT_PAID` não significa dinheiro recebido: a primeira cobrança pode
     * nascer PENDING com vencimento futuro. Só `PAYMENT_CONFIRMED` paga.
     */
    it('does not mark the subscription as paid', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      const saved = subscriptionRepository.save.mock
        .calls[0][0] as Subscription;
      expect(saved.paidUntil).toBeNull();
    });

    it('records the payer customer as audit trail', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      expect(session.asaasCustomerId).toBe('cus_000008693695');
    });

    it('applies the subscription split template after fulfillment', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      expect(subscriptionSplitReconciler.reconcile).toHaveBeenCalledWith({
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        cityId: 'city-1',
      });
    });

    it('falls back to a monthly cycle when the payload has no due date', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest({ nextDueDate: null }));

      const saved = subscriptionRepository.save.mock
        .calls[0][0] as Subscription;
      expect(saved.nextDueDate).not.toBeNull();
    });
  });

  describe('MODULE', () => {
    it('creates the module subscription bound to the catalog item', async () => {
      const session = sessionFor('MODULE');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      const saved = subscriptionRepository.save.mock
        .calls[0][0] as Subscription;
      expect(saved.kind).toBe('MODULE');
      expect(saved.catalogItemId).toBe(CATALOG_ITEM_ID);
    });

    it('applies the subscription split template for module checkout', async () => {
      const session = sessionFor('MODULE');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      expect(subscriptionSplitReconciler.reconcile).toHaveBeenCalledWith({
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        cityId: 'city-1',
      });
    });

    it('refuses a module session that lost its catalog item', async () => {
      const session = sessionFor('MODULE', { catalogItemId: null });
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(subscriptionRequest());

      expect(output).toEqual({
        success: false,
        reason: 'CATALOG_ITEM_NOT_FOUND',
      });
      expect(subscriptionRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('SERVICE', () => {
    it('creates the pending purchase from the payment event', async () => {
      const session = sessionFor('SERVICE');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(paymentRequest());

      const saved = servicePurchaseRepository.save.mock
        .calls[0][0] as ServicePurchase;
      expect(saved.status).toBe('PENDING_PAYMENT');
      expect(saved.catalogItemId).toBe(CATALOG_ITEM_ID);
      expect(saved.asaasPaymentId).toBe(ASAAS_PAYMENT_ID);
      expect(saved.price.toCents()).toBe(9_990);
      expect(output).toMatchObject({
        success: true,
        result: { servicePurchaseId: saved.id, subscriptionId: null },
      });
      expect(session.status).toBe('FULFILLED');
      expect(session.asaasPaymentId).toBe(ASAAS_PAYMENT_ID);
    });

    it('does not apply subscription split for one-off service checkout', async () => {
      const session = sessionFor('SERVICE');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(paymentRequest());

      expect(subscriptionSplitReconciler.reconcile).not.toHaveBeenCalled();
    });

    it('reuses the purchase already created for the same payment', async () => {
      const session = sessionFor('SERVICE');
      const existing = ServicePurchase.createPending({
        establishmentId: ESTABLISHMENT_ID,
        catalogItemId: CATALOG_ITEM_ID,
        priceCents: 9_990,
        billingType: 'PIX',
        asaasPaymentId: ASAAS_PAYMENT_ID,
      });
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      servicePurchaseRepository.findByAsaasPaymentId.mockResolvedValue(existing);

      const output = await useCase.execute(paymentRequest());

      expect(servicePurchaseRepository.save).not.toHaveBeenCalled();
      expect(output).toMatchObject({
        success: true,
        result: { servicePurchaseId: existing.id, alreadyFulfilled: true },
      });
      expect(session.status).toBe('FULFILLED');
    });
  });

  describe('qual evento cumpre qual intenção', () => {
    /**
     * `PAYMENT_CREATED` chega ANTES de `SUBSCRIPTION_CREATED` (medido) e já traz
     * o id da assinatura. Deixar que ele criasse a assinatura gravaria o
     * vencimento da cobrança no lugar do próximo ciclo.
     */
    it('does not let a payment event create a subscription', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(
        paymentRequest({ asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID }),
      );

      expect(output).toEqual({
        success: false,
        reason: 'CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH',
      });
      expect(subscriptionRepository.save).not.toHaveBeenCalled();
      expect(session.status).toBe('PENDING');
    });

    it('does not let a subscription event create a one-off purchase', async () => {
      const session = sessionFor('SERVICE');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(subscriptionRequest());

      expect(output).toEqual({
        success: false,
        reason: 'CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH',
      });
      expect(servicePurchaseRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('PAYMENT_METHOD_CHANGE', () => {
    /** Troca de forma de pagamento: substituição com compensação após pagamento. */
    it('creates the replacement subscription and cancels the replaced one', async () => {
      const session = sessionFor('PAYMENT_METHOD_CHANGE', {
        replacesSubscriptionId: REPLACED_SUBSCRIPTION_ID,
      });
      const replaced = activeBaseSubscription();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      subscriptionRepository.findById.mockResolvedValue(replaced);

      const output = await useCase.execute(subscriptionRequest());

      const savedNew = subscriptionRepository.save.mock.calls[0][0] as Subscription;
      const savedOld = subscriptionRepository.save.mock.calls[1][0] as Subscription;
      expect(savedNew.asaasSubscriptionId).toBe(ASAAS_SUBSCRIPTION_ID);
      expect(savedNew.status).toBe('ACTIVE');
      expect(asaasProvider.cancelSubscription).toHaveBeenCalledWith(
        REPLACED_ASAAS_SUBSCRIPTION_ID,
      );
      expect(savedOld.id).toBe(REPLACED_SUBSCRIPTION_ID);
      expect(savedOld.status).toBe('CANCELED');
      expect(savedOld.paidUntil).toEqual(NEXT_DUE_DATE);
      expect(output).toMatchObject({
        success: true,
        result: { subscriptionId: savedNew.id },
      });
      expect(session.status).toBe('FULFILLED');
    });

    it('applies the subscription split template for payment method change', async () => {
      const session = sessionFor('PAYMENT_METHOD_CHANGE', {
        replacesSubscriptionId: REPLACED_SUBSCRIPTION_ID,
      });
      const replaced = activeBaseSubscription();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      subscriptionRepository.findById.mockResolvedValue(replaced);

      await useCase.execute(subscriptionRequest());

      expect(subscriptionSplitReconciler.reconcile).toHaveBeenCalledWith({
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        cityId: 'city-1',
      });
    });

    it('keeps the new subscription when canceling the replaced one fails', async () => {
      const session = sessionFor('PAYMENT_METHOD_CHANGE', {
        replacesSubscriptionId: REPLACED_SUBSCRIPTION_ID,
      });
      const replaced = activeBaseSubscription();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      subscriptionRepository.findById.mockResolvedValue(replaced);
      asaasProvider.cancelSubscription.mockRejectedValue(new Error('Asaas down'));

      const output = await useCase.execute(subscriptionRequest());

      expect(subscriptionRepository.save).toHaveBeenCalledTimes(1);
      expect(replaced.status).toBe('ACTIVE');
      expect(output.success).toBe(true);
      expect(session.status).toBe('FULFILLED');
    });

    it('does not cancel module subscriptions when replacing the base plan', async () => {
      const session = sessionFor('PAYMENT_METHOD_CHANGE', {
        replacesSubscriptionId: REPLACED_SUBSCRIPTION_ID,
      });
      const replaced = activeBaseSubscription();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      subscriptionRepository.findById.mockResolvedValue(replaced);

      await useCase.execute(subscriptionRequest());

      expect(asaasProvider.cancelSubscription).toHaveBeenCalledTimes(1);
      expect(asaasProvider.cancelSubscription).toHaveBeenCalledWith(
        REPLACED_ASAAS_SUBSCRIPTION_ID,
      );
    });

    it('refuses fulfillment when the replaced subscription is missing', async () => {
      const session = sessionFor('PAYMENT_METHOD_CHANGE', {
        replacesSubscriptionId: REPLACED_SUBSCRIPTION_ID,
      });
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      subscriptionRepository.findById.mockResolvedValue(null);

      const output = await useCase.execute(subscriptionRequest());

      expect(output).toEqual({
        success: false,
        reason: 'SUBSCRIPTION_NOT_FOUND',
      });
      expect(subscriptionRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('idempotência', () => {
    it('creates a single subscription when the event is redelivered', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());
      const output = await useCase.execute(subscriptionRequest());

      expect(subscriptionRepository.save).toHaveBeenCalledTimes(1);
      expect(output).toMatchObject({
        success: true,
        result: { alreadyFulfilled: true },
      });
    });

    /**
     * Assinatura do fluxo antigo (task 011) atingida por um
     * `SUBSCRIPTION_CREATED` tardio: reaproveitada, nunca duplicada.
     */
    it('reuses a subscription that already exists for the same Asaas id', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      const existing = Subscription.createBaseFromCheckout({
        establishmentId: ESTABLISHMENT_ID,
        billingType: 'PIX',
        contractedPriceCents: 9_990,
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        nextDueDate: NEXT_DUE_DATE,
      });
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      subscriptionRepository.findByAsaasSubscriptionId.mockResolvedValue(
        existing,
      );

      const output = await useCase.execute(subscriptionRequest());

      expect(subscriptionRepository.save).not.toHaveBeenCalled();
      expect(output).toMatchObject({
        success: true,
        result: { subscriptionId: existing.id, alreadyFulfilled: true },
      });
      // A sessão ainda é fechada: é assim que uma queda entre gravar a
      // assinatura e gravar a sessão se resolve na reentrega.
      expect(session.status).toBe('FULFILLED');
    });

    /**
     * `SUBSCRIPTION_CREATED` pode ultrapassar o `CHECKOUT_PAID`: a sessão vai de
     * PENDING direto para FULFILLED, sem passar por PAID.
     */
    it('fulfills straight from PENDING when the paid event has not landed', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      expect(session.status).toBe('FULFILLED');
    });

    it('skips split reconciliation when the session was already fulfilled', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      session.markFulfilled({ asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID });
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await useCase.execute(subscriptionRequest());

      expect(subscriptionSplitReconciler.reconcile).not.toHaveBeenCalled();
    });

    it('propagates split reconciliation errors for retry', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);
      const retryable = new Error('Asaas split update failed');
      subscriptionSplitReconciler.reconcile.mockRejectedValue(retryable);

      await expect(useCase.execute(subscriptionRequest())).rejects.toBe(
        retryable,
      );
    });
  });

  describe('sessões que não podem ser cumpridas', () => {
    it('reports a checkout id that matches no session', async () => {
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(null);

      const output = await useCase.execute(subscriptionRequest());

      expect(output).toEqual({
        success: false,
        reason: 'CHECKOUT_SESSION_NOT_FOUND',
      });
    });

    /**
     * `externalReference` não propaga para assinatura nem cobrança: a busca
     * secundária dos eventos `CHECKOUT_*` não pode ser tentada aqui.
     */
    it('never falls back to the session id, which the payload does not carry', async () => {
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(null);

      await useCase.execute(subscriptionRequest());

      expect(checkoutSessionRepository.findById).not.toHaveBeenCalled();
    });

    it('refuses to resurrect an expired session', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      session.expire();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(subscriptionRequest());

      expect(output).toEqual({
        success: false,
        reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL',
      });
      expect(subscriptionRepository.save).not.toHaveBeenCalled();
    });

    it('refuses a subscription event without the subscription id', async () => {
      const session = sessionFor('BASE_SUBSCRIPTION');
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const output = await useCase.execute(
        subscriptionRequest({ asaasSubscriptionId: null }),
      );

      expect(output).toEqual({
        success: false,
        reason: 'CHECKOUT_FULFILLMENT_ANCHOR_MISSING',
      });
    });
  });
});
