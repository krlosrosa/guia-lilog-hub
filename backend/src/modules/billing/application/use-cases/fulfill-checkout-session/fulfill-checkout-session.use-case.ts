import { Injectable, Logger } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { SubscriptionSplitReconciler } from '~/modules/billing/application/services/subscription-split-reconciler.service';
import type {
  FulfillCheckoutSessionOutput,
  FulfillCheckoutSessionTrigger,
  IFulfillCheckoutSessionUseCaseRequestDto,
} from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.interface';
import { resolveCheckoutSession } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/resolve-checkout-session';
import {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON,
  CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON,
  CHECKOUT_SESSION_ALREADY_TERMINAL_REASON,
  CHECKOUT_SESSION_NOT_FOUND_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutIntent } from '~/modules/billing/domain/checkout-session.types';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import { addDays } from '~/modules/billing/domain/services/billing-status.service';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';

/**
 * Usado só quando o Asaas não manda `nextDueDate` — nunca aconteceu no envelope
 * medido, mas a coluna local não é anulável na criação.
 */
const DEFAULT_CYCLE_DAYS = 30;

/**
 * Qual intenção cada evento materializa. A assinatura recorrente só é criada por
 * `SUBSCRIPTION_CREATED`, mesmo que o `PAYMENT_CREATED` chegue antes (a ordem
 * medida) e já carregue o id da assinatura: só o objeto de assinatura traz o
 * ciclo seguinte correto.
 */
const INTENTS_BY_TRIGGER: Record<
  FulfillCheckoutSessionTrigger,
  readonly CheckoutIntent[]
> = {
  SUBSCRIPTION_CREATED: ['BASE_SUBSCRIPTION', 'MODULE', 'PAYMENT_METHOD_CHANGE'],
  PAYMENT_CREATED: ['SERVICE'],
};

/**
 * Transforma uma sessão de checkout paga no objeto local correspondente:
 * assinatura para `BASE_SUBSCRIPTION`/`MODULE`, compra para `SERVICE`.
 *
 * ## Idempotência
 *
 * Três camadas, nesta ordem:
 *
 * 1. Sessão já `FULFILLED` devolve sucesso sem escrever nada — cobre reentrega
 *    do mesmo evento com id novo, que o ledger `webhook_events` não barra.
 * 2. Objeto local já existente (busca por `asaas_subscription_id` /
 *    `asaas_payment_id`, ambos únicos) é reaproveitado em vez de recriado. É o
 *    que também protege a assinatura do fluxo antigo (task 011) contra um
 *    `SUBSCRIPTION_CREATED` tardio, e o que permite fechar uma sessão que ficou
 *    para trás se o processo caiu entre gravar a assinatura e gravar a sessão.
 * 3. `markFulfilled` é no-op quando a sessão já está `FULFILLED`.
 *
 * ## O que NÃO faz
 *
 * Não marca `paid_until` nem confirma pagamento. Medido em 14/08/2026:
 * `CHECKOUT_PAID` significa cartão aceito e assinatura criada, **não** dinheiro
 * recebido — a primeira cobrança pode nascer `PENDING` com vencimento futuro.
 * Quem confirma dinheiro continua sendo `PAYMENT_CONFIRMED`/`PAYMENT_RECEIVED`.
 */
@Injectable()
export class FulfillCheckoutSessionUseCase extends AbstractUseCase<
  IFulfillCheckoutSessionUseCaseRequestDto,
  FulfillCheckoutSessionOutput
> {
  private readonly logger = new Logger(FulfillCheckoutSessionUseCase.name);

  constructor(
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly servicePurchaseRepository: ServicePurchaseRepository,
    private readonly asaasProvider: AsaasProvider,
    private readonly subscriptionSplitReconciler: SubscriptionSplitReconciler,
  ) {
    super();
  }

  async execute(
    input: IFulfillCheckoutSessionUseCaseRequestDto,
  ): Promise<FulfillCheckoutSessionOutput> {
    // Mesmo resolvedor dos eventos `CHECKOUT_*`, porém sem a segunda âncora:
    // `externalReference` não propaga para assinatura nem cobrança.
    const resolved = await resolveCheckoutSession(
      this.checkoutSessionRepository,
      { asaasCheckoutId: input.asaasCheckoutId, externalReference: null },
    );

    if (!resolved) {
      return { success: false, reason: CHECKOUT_SESSION_NOT_FOUND_REASON };
    }

    const session = resolved.session;

    if (!INTENTS_BY_TRIGGER[input.trigger].includes(session.intent)) {
      return {
        success: false,
        reason: CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON,
      };
    }

    if (input.asaasCustomerId) {
      session.recordPayerCustomer(input.asaasCustomerId);
    }

    if (session.status === 'FULFILLED') {
      return this.alreadyFulfilled(session);
    }

    if (session.isTerminal()) {
      return {
        success: false,
        reason: CHECKOUT_SESSION_ALREADY_TERMINAL_REASON,
      };
    }

    switch (session.intent) {
      case 'SERVICE':
        return this.fulfillServicePurchase(session, input);
      case 'PAYMENT_METHOD_CHANGE':
        return this.fulfillPaymentMethodChange(session, input);
      case 'BASE_SUBSCRIPTION':
      case 'MODULE':
        return this.fulfillSubscription(session, input);
    }
  }

  private async fulfillSubscription(
    session: CheckoutSession,
    input: IFulfillCheckoutSessionUseCaseRequestDto,
  ): Promise<FulfillCheckoutSessionOutput> {
    const asaasSubscriptionId = input.asaasSubscriptionId;

    if (!asaasSubscriptionId) {
      return {
        success: false,
        reason: CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON,
      };
    }

    const existing =
      await this.subscriptionRepository.findByAsaasSubscriptionId(
        asaasSubscriptionId,
      );
    const subscription =
      existing ?? buildSubscription(session, input, asaasSubscriptionId);

    if (!subscription) {
      return { success: false, reason: CATALOG_ITEM_NOT_FOUND_REASON };
    }

    if (!existing) {
      await this.subscriptionRepository.save(subscription);
    }

    const transition = session.markFulfilled({
      asaasSubscriptionId,
      asaasPaymentId: input.asaasPaymentId,
    });

    if (!transition.ok) {
      return {
        success: false,
        reason: CHECKOUT_SESSION_ALREADY_TERMINAL_REASON,
      };
    }

    await this.checkoutSessionRepository.save(session);
    await this.reconcileSubscriptionSplit(session, asaasSubscriptionId);
    this.logFulfilled(session, {
      subscriptionId: subscription.id,
      servicePurchaseId: null,
      reused: Boolean(existing),
    });

    return {
      success: true,
      result: {
        checkoutSessionId: session.id,
        subscriptionId: subscription.id,
        servicePurchaseId: null,
        alreadyFulfilled: Boolean(existing),
      },
    };
  }

  private async fulfillServicePurchase(
    session: CheckoutSession,
    input: IFulfillCheckoutSessionUseCaseRequestDto,
  ): Promise<FulfillCheckoutSessionOutput> {
    const asaasPaymentId = input.asaasPaymentId;

    if (!asaasPaymentId) {
      return {
        success: false,
        reason: CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON,
      };
    }

    const catalogItemId = session.catalogItemId;

    if (!catalogItemId) {
      return { success: false, reason: CATALOG_ITEM_NOT_FOUND_REASON };
    }

    const existing =
      await this.servicePurchaseRepository.findByAsaasPaymentId(asaasPaymentId);
    // Nasce `PENDING_PAYMENT`: o avulso só vira `PAID` no `PAYMENT_CONFIRMED`.
    const servicePurchase =
      existing ??
      ServicePurchase.createPending({
        establishmentId: session.establishmentId,
        catalogItemId,
        priceCents: session.amount.toCents(),
        billingType: input.billingType,
        asaasPaymentId,
      });

    if (!existing) {
      await this.servicePurchaseRepository.save(servicePurchase);
    }

    const transition = session.markFulfilled({ asaasPaymentId });

    if (!transition.ok) {
      return {
        success: false,
        reason: CHECKOUT_SESSION_ALREADY_TERMINAL_REASON,
      };
    }

    await this.checkoutSessionRepository.save(session);
    this.logFulfilled(session, {
      subscriptionId: null,
      servicePurchaseId: servicePurchase.id,
      reused: Boolean(existing),
    });

    return {
      success: true,
      result: {
        checkoutSessionId: session.id,
        subscriptionId: null,
        servicePurchaseId: servicePurchase.id,
        alreadyFulfilled: Boolean(existing),
      },
    };
  }

  /**
   * Replacement flow: the new subscription is provisioned first; the replaced
   * row is canceled only after payment succeeds. Module subscriptions are
   * independent and are never canceled in cascade here.
   */
  private async fulfillPaymentMethodChange(
    session: CheckoutSession,
    input: IFulfillCheckoutSessionUseCaseRequestDto,
  ): Promise<FulfillCheckoutSessionOutput> {
    const asaasSubscriptionId = input.asaasSubscriptionId;

    if (!asaasSubscriptionId) {
      return {
        success: false,
        reason: CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON,
      };
    }

    const replacedSubscriptionId = session.replacesSubscriptionId;

    if (!replacedSubscriptionId) {
      return { success: false, reason: SUBSCRIPTION_NOT_FOUND_REASON };
    }

    const replacedSubscription =
      await this.subscriptionRepository.findById(replacedSubscriptionId);

    if (!replacedSubscription || replacedSubscription.isCanceled()) {
      return { success: false, reason: SUBSCRIPTION_NOT_FOUND_REASON };
    }

    const existing =
      await this.subscriptionRepository.findByAsaasSubscriptionId(
        asaasSubscriptionId,
      );
    const subscription =
      existing ??
      buildReplacementSubscription(
        session,
        input,
        replacedSubscription,
        asaasSubscriptionId,
      );

    if (!subscription) {
      return { success: false, reason: CATALOG_ITEM_NOT_FOUND_REASON };
    }

    if (!existing) {
      await this.subscriptionRepository.save(subscription);
    }

    const transition = session.markFulfilled({
      asaasSubscriptionId,
      asaasPaymentId: input.asaasPaymentId,
    });

    if (!transition.ok) {
      return {
        success: false,
        reason: CHECKOUT_SESSION_ALREADY_TERMINAL_REASON,
      };
    }

    await this.checkoutSessionRepository.save(session);
    await this.cancelReplacedSubscriptionAfterReplacement({
      session,
      replacedSubscription,
      newSubscriptionId: subscription.id,
      newAsaasSubscriptionId: asaasSubscriptionId,
    });

    await this.reconcileSubscriptionSplit(session, asaasSubscriptionId);
    this.logFulfilled(session, {
      subscriptionId: subscription.id,
      servicePurchaseId: null,
      reused: Boolean(existing),
    });

    return {
      success: true,
      result: {
        checkoutSessionId: session.id,
        subscriptionId: subscription.id,
        servicePurchaseId: null,
        alreadyFulfilled: Boolean(existing),
      },
    };
  }

  private async reconcileSubscriptionSplit(
    session: CheckoutSession,
    asaasSubscriptionId: string,
  ): Promise<void> {
    await this.subscriptionSplitReconciler.reconcile({
      asaasSubscriptionId,
      cityId: session.cityId,
    });
  }

  private async cancelReplacedSubscriptionAfterReplacement(input: {
    session: CheckoutSession;
    replacedSubscription: Subscription;
    newSubscriptionId: string;
    newAsaasSubscriptionId: string;
  }): Promise<void> {
    const { replacedSubscription } = input;

    if (replacedSubscription.isCanceled()) {
      return;
    }

    const paidUntil = replacedSubscription.nextDueDate;

    try {
      await this.asaasProvider.cancelSubscription(
        replacedSubscription.asaasSubscriptionId,
      );
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          event: 'checkout_replacement_cancel_failed',
          checkoutSessionId: input.session.id,
          replacedSubscriptionId: replacedSubscription.id,
          newSubscriptionId: input.newSubscriptionId,
          newAsaasSubscriptionId: input.newAsaasSubscriptionId,
          error: error instanceof Error ? error.message : 'Unknown error',
        }),
      );
      return;
    }

    replacedSubscription.cancel(paidUntil);
    await this.subscriptionRepository.save(replacedSubscription);
  }

  /**
   * A sessão já foi cumprida. Os ids do objeto local não são relidos: nada
   * depende deles neste caminho, e a consulta extra não pagaria por si.
   */
  private async alreadyFulfilled(
    session: CheckoutSession,
  ): Promise<FulfillCheckoutSessionOutput> {
    await this.checkoutSessionRepository.save(session);

    return {
      success: true,
      result: {
        checkoutSessionId: session.id,
        subscriptionId: null,
        servicePurchaseId: null,
        alreadyFulfilled: true,
      },
    };
  }

  private logFulfilled(
    session: CheckoutSession,
    detail: {
      subscriptionId: string | null;
      servicePurchaseId: string | null;
      reused: boolean;
    },
  ): void {
    this.logger.log(
      JSON.stringify({
        event: 'checkout_session_fulfilled',
        checkoutSessionId: session.id,
        intent: session.intent,
        establishmentId: session.establishmentId,
        ...detail,
      }),
    );
  }
}

/**
 * Devolve `null` quando a sessão de módulo perdeu o item de catálogo — dado
 * corrompido, não fluxo normal: a criação da sessão sempre grava o item.
 */
function buildSubscription(
  session: CheckoutSession,
  input: IFulfillCheckoutSessionUseCaseRequestDto,
  asaasSubscriptionId: string,
): Subscription | null {
  const shared = {
    establishmentId: session.establishmentId,
    billingType: input.billingType,
    // Preço congelado na sessão, nunca o `value` do webhook: dinheiro é
    // resolvido no servidor, e o webhook é entrada externa.
    contractedPriceCents: session.amount.toCents(),
    asaasSubscriptionId,
    nextDueDate: input.nextDueDate ?? addDays(new Date(), DEFAULT_CYCLE_DAYS),
    cardBrand: input.card.brand,
    cardLast4: input.card.last4,
  };

  if (session.intent !== 'MODULE') {
    return Subscription.createBaseFromCheckout(shared);
  }

  if (!session.catalogItemId) {
    return null;
  }

  return Subscription.createModuleFromCheckout({
    ...shared,
    catalogItemId: session.catalogItemId,
  });
}

function buildReplacementSubscription(
  session: CheckoutSession,
  input: IFulfillCheckoutSessionUseCaseRequestDto,
  replacedSubscription: Subscription,
  asaasSubscriptionId: string,
): Subscription | null {
  const shared = {
    establishmentId: session.establishmentId,
    billingType: input.billingType,
    contractedPriceCents: session.amount.toCents(),
    asaasSubscriptionId,
    nextDueDate: input.nextDueDate ?? addDays(new Date(), DEFAULT_CYCLE_DAYS),
    cardBrand: input.card.brand,
    cardLast4: input.card.last4,
  };

  if (replacedSubscription.kind === 'BASE') {
    return Subscription.createBaseFromCheckout(shared);
  }

  const catalogItemId = replacedSubscription.catalogItemId;

  if (!catalogItemId) {
    return null;
  }

  return Subscription.createModuleFromCheckout({
    ...shared,
    catalogItemId,
  });
}
