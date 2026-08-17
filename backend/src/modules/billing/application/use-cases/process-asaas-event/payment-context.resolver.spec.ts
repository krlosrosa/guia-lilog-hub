import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import type { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { CheckoutFulfillmentPendingError } from '~/modules/billing/application/use-cases/process-asaas-event/checkout-fulfillment-pending.error';
import { PaymentContextResolver } from '~/modules/billing/application/use-cases/process-asaas-event/payment-context.resolver';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import type { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';

const ASAAS_CHECKOUT_ID = '5d04706d-8236-4f3a-96fa-ac4d75ae5a59';
const ASAAS_SUBSCRIPTION_ID = 'sub_66zib28oy2js16v6';
const ESTABLISHMENT_ID = 'establishment-1';
const CITY_ID = 'city-1';

function payment(
  overrides: Partial<AsaasWebhookPaymentPayload> = {},
): AsaasWebhookPaymentPayload {
  return {
    id: 'pay_pmleucuf86ogm7c1',
    customer: 'cus_000008693695',
    subscription: ASAAS_SUBSCRIPTION_ID,
    checkoutSession: ASAAS_CHECKOUT_ID,
    billingType: 'CREDIT_CARD',
    value: 99.9,
    dueDate: '2026-09-15',
    ...overrides,
  };
}

function openSession(): CheckoutSession {
  const session = CheckoutSession.open({
    ownerId: 'owner-1',
    establishmentId: ESTABLISHMENT_ID,
    cityId: CITY_ID,
    intent: 'BASE_SUBSCRIPTION',
    amountCents: 9_990,
    expiresAt: new Date('2026-08-14T13:00:00.000Z'),
  });

  session.attachAsaasCheckout({
    asaasCheckoutId: ASAAS_CHECKOUT_ID,
    checkoutUrl: null,
  });

  return session;
}

describe('PaymentContextResolver', () => {
  let subscriptionRepository: {
    findByAsaasSubscriptionId: ReturnType<typeof vi.fn>;
  };
  let servicePurchaseRepository: {
    findByAsaasPaymentId: ReturnType<typeof vi.fn>;
  };
  let checkoutSessionRepository: {
    findByAsaasCheckoutId: ReturnType<typeof vi.fn>;
  };
  let establishmentsFacade: { findBillingContextsByIds: ReturnType<typeof vi.fn> };
  let resolver: PaymentContextResolver;

  beforeEach(() => {
    subscriptionRepository = {
      findByAsaasSubscriptionId: vi.fn().mockResolvedValue(null),
    };
    servicePurchaseRepository = {
      findByAsaasPaymentId: vi.fn().mockResolvedValue(null),
    };
    checkoutSessionRepository = {
      findByAsaasCheckoutId: vi.fn().mockResolvedValue(null),
    };
    establishmentsFacade = {
      findBillingContextsByIds: vi
        .fn()
        .mockResolvedValue(
          new Map([[ESTABLISHMENT_ID, { id: ESTABLISHMENT_ID, cityId: CITY_ID }]]),
        ),
    };
    resolver = new PaymentContextResolver(
      subscriptionRepository as unknown as SubscriptionRepository,
      servicePurchaseRepository as unknown as ServicePurchaseRepository,
      checkoutSessionRepository as unknown as CheckoutSessionRepository,
      establishmentsFacade as unknown as EstablishmentsFacade,
    );
  });

  it('resolves the context from a known subscription', async () => {
    subscriptionRepository.findByAsaasSubscriptionId.mockResolvedValue(
      Subscription.createBaseFromCheckout({
        establishmentId: ESTABLISHMENT_ID,
        billingType: 'CREDIT_CARD',
        contractedPriceCents: 9_990,
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        nextDueDate: new Date('2026-10-15T00:00:00.000Z'),
      }),
    );

    const context = await resolver.resolve(payment());

    expect(context).toMatchObject({
      establishmentId: ESTABLISHMENT_ID,
      cityId: CITY_ID,
      amountCents: 9_990,
      billingType: 'CREDIT_CARD',
    });
    // Assinatura conhecida: nem chega a olhar a sessão.
    expect(checkoutSessionRepository.findByAsaasCheckoutId).not.toHaveBeenCalled();
  });

  /**
   * Ordem MEDIDA no sandbox: o `PAYMENT_CREATED` chegou 6s antes do
   * `SUBSCRIPTION_CREATED`. Devolver `null` aqui perderia fatura e comissão, por
   * isso o evento volta para a fila.
   */
  describe('corrida de ordenação', () => {
    it('asks for a retry when the payment beat the subscription event', async () => {
      const session = openSession();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await expect(resolver.resolve(payment())).rejects.toBeInstanceOf(
        CheckoutFulfillmentPendingError,
      );
    });

    it('carries the anchors in the error, for the ledger and for logs', async () => {
      const session = openSession();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      const error = await resolver.resolve(payment()).catch((caught) => caught);

      expect(error).toMatchObject({
        reason: 'CHECKOUT_FULFILLMENT_PENDING',
        retryable: true,
        context: {
          asaasPaymentId: 'pay_pmleucuf86ogm7c1',
          asaasCheckoutId: ASAAS_CHECKOUT_ID,
          checkoutSessionId: session.id,
        },
      });
    });

    it('retries while the session is only PAID, since fulfillment is still due', async () => {
      const session = openSession();
      session.markPaid();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await expect(resolver.resolve(payment())).rejects.toBeInstanceOf(
        CheckoutFulfillmentPendingError,
      );
    });
  });

  /**
   * Sem sessão em aberto o retry não convergiria: queimaria as 5 tentativas da
   * fila para chegar ao mesmo lugar. Mantém o retorno silencioso de sempre.
   */
  describe('retorno silencioso', () => {
    it('stays silent for a payment that carries no checkout anchor', async () => {
      const context = await resolver.resolve(
        payment({ checkoutSession: null, subscription: 'sub_desconhecida' }),
      );

      expect(context).toBeNull();
      expect(
        checkoutSessionRepository.findByAsaasCheckoutId,
      ).not.toHaveBeenCalled();
    });

    it('stays silent when the checkout id matches no session', async () => {
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(null);

      await expect(resolver.resolve(payment())).resolves.toBeNull();
    });

    it('stays silent when the session is already fulfilled', async () => {
      const session = openSession();
      session.markFulfilled({ asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID });
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await expect(resolver.resolve(payment())).resolves.toBeNull();
    });

    it('stays silent when the session expired', async () => {
      const session = openSession();
      session.expire();
      checkoutSessionRepository.findByAsaasCheckoutId.mockResolvedValue(session);

      await expect(resolver.resolve(payment())).resolves.toBeNull();
    });
  });
});
