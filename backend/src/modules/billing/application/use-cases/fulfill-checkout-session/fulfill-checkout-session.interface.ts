import type { AsaasCardFingerprint } from '~/modules/billing/application/acl/asaas-subscription.acl';
import type {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON,
  CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON,
  CHECKOUT_SESSION_ALREADY_TERMINAL_REASON,
  CHECKOUT_SESSION_NOT_FOUND_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

/**
 * Evento que disparou o fulfillment. Não é metadado: define **qual** intenção
 * pode ser materializada, porque assinatura recorrente só nasce de
 * `SUBSCRIPTION_CREATED` e serviço avulso só de `PAYMENT_CREATED` (avulso não
 * gera assinatura no Asaas). Manter a regra aqui evita que um `PAYMENT_CREATED`
 * de assinatura — que na ordem medida chega **primeiro** — crie a assinatura
 * local com o vencimento errado, pulando a etapa que traz o ciclo correto.
 */
export type FulfillCheckoutSessionTrigger =
  | 'SUBSCRIPTION_CREATED'
  | 'PAYMENT_CREATED';

export interface IFulfillCheckoutSessionUseCaseRequestDto {
  trigger: FulfillCheckoutSessionTrigger;
  /** Âncora única (`checkout_sessions.asaas_checkout_id`). */
  asaasCheckoutId: string;
  asaasSubscriptionId: string | null;
  asaasPaymentId: string | null;
  /** Auditoria: o `cus_*` que o pagador criou na página hospedada. */
  asaasCustomerId: string | null;
  billingType: BillingType;
  /** Como veio do Asaas — já é o próximo ciclo, não o eco do que enviamos. */
  nextDueDate: Date | null;
  card: AsaasCardFingerprint;
}

export interface IFulfillCheckoutSessionUseCaseResponseDto {
  checkoutSessionId: string;
  subscriptionId: string | null;
  servicePurchaseId: string | null;
  /**
   * True quando nada foi criado porque a sessão já estava `FULFILLED` ou o
   * objeto local já existia — reentrega e chegada fora de ordem passam por aqui.
   */
  alreadyFulfilled: boolean;
}

export type FulfillCheckoutSessionFailureReason =
  | typeof CHECKOUT_SESSION_NOT_FOUND_REASON
  | typeof CHECKOUT_SESSION_ALREADY_TERMINAL_REASON
  | typeof CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON
  | typeof CHECKOUT_FULFILLMENT_ANCHOR_MISSING_REASON
  | typeof CATALOG_ITEM_NOT_FOUND_REASON
  | typeof SUBSCRIPTION_NOT_FOUND_REASON;

export type FulfillCheckoutSessionOutput =
  | { success: true; result: IFulfillCheckoutSessionUseCaseResponseDto }
  | { success: false; reason: FulfillCheckoutSessionFailureReason };
