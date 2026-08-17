export type AsaasPaymentWebhookEventType =
  | 'PAYMENT_CREATED'
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_RECEIVED'
  | 'PAYMENT_OVERDUE'
  | 'PAYMENT_REFUNDED'
  | 'PAYMENT_DELETED';

export type AsaasCheckoutWebhookEventType =
  | 'CHECKOUT_PAID'
  | 'CHECKOUT_CANCELED'
  | 'CHECKOUT_EXPIRED';

/** Aceito e apenas registrado em log nesta entrega — sem handler de negócio. */
export const SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK_EVENT =
  'SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK' as const;

/** Único evento da família `SUBSCRIPTION_*` com handler de negócio (task 8.0). */
export const SUBSCRIPTION_CREATED_EVENT = 'SUBSCRIPTION_CREATED' as const;

export type AsaasWebhookEventType =
  | AsaasPaymentWebhookEventType
  | AsaasCheckoutWebhookEventType
  | typeof SUBSCRIPTION_CREATED_EVENT
  | typeof SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK_EVENT;

const CHECKOUT_WEBHOOK_EVENT_TYPES: readonly AsaasCheckoutWebhookEventType[] = [
  'CHECKOUT_PAID',
  'CHECKOUT_CANCELED',
  'CHECKOUT_EXPIRED',
];

export function isCheckoutWebhookEventType(
  eventType: string,
): eventType is AsaasCheckoutWebhookEventType {
  return CHECKOUT_WEBHOOK_EVENT_TYPES.includes(
    eventType as AsaasCheckoutWebhookEventType,
  );
}

export interface AsaasWebhookSplitEntry {
  walletId?: string;
  percentualValue?: number;
  fixedValue?: number;
  totalValue?: number;
}

/**
 * Só bandeira e final do cartão. O token que chega no envelope está
 * **deliberadamente ausente** deste tipo: persistir o token reintroduz
 * gestão de cartão, exatamente o que o checkout hospedado elimina. O que não é
 * declarado aqui não tem como ser gravado por engano.
 */
export interface AsaasWebhookCreditCardPayload {
  /** Já vem mascarado pelo Asaas, com os últimos 4 dígitos. */
  creditCardNumber?: string | null;
  creditCardBrand?: string | null;
}

export interface AsaasWebhookPaymentPayload {
  id: string;
  customer?: string;
  subscription?: string;
  /**
   * Âncora da sessão local (`checkout_sessions.asaas_checkout_id`). Medido em
   * 14/08/2026: é a **única** para esta família — `externalReference` chega
   * `null` aqui, ao contrário dos eventos `CHECKOUT_*`.
   */
  checkoutSession?: string | null;
  billingType?: 'CREDIT_CARD' | 'PIX' | 'BOLETO';
  value?: number;
  netValue?: number;
  status?: string;
  dueDate?: string;
  paymentDate?: string | null;
  confirmedDate?: string | null;
  invoiceUrl?: string | null;
  externalReference?: string | null;
  creditCard?: AsaasWebhookCreditCardPayload | null;
  split?: AsaasWebhookSplitEntry[];
}

/**
 * Campos lidos pelo `AsaasSubscriptionAcl`. Shape **medido** no envelope real de
 * `SUBSCRIPTION_CREATED` (`test/contracts/asaas/checkout-webhook-envelopes.json`).
 */
export interface AsaasWebhookSubscriptionPayload {
  id: string;
  customer?: string | null;
  checkoutSession?: string | null;
  billingType?: 'CREDIT_CARD' | 'PIX' | 'BOLETO';
  value?: number;
  nextDueDate?: string | null;
  cycle?: string | null;
  status?: string | null;
  externalReference?: string | null;
  creditCard?: AsaasWebhookCreditCardPayload | null;
  split?: AsaasWebhookSplitEntry[] | null;
}

/**
 * Só os campos que o `CheckoutSessionAcl` lê. O objeto real traz muito mais
 * (`items`, `callback`, `billingTypes`, `chargeTypes`, `split`, `subscription`,
 * `installment`, `customerData`, `minutesToExpire`, `link`); eles são
 * deliberadamente descartados — ver a lista comentada no ACL.
 *
 * Shape derivado da documentação oficial do Asaas (§"Eventos para Checkout"),
 * **não** de uma captura nossa: o spike da task 1.0 não conseguiu gravar um
 * envelope real de `CHECKOUT_*` (exigia pagamento real + túnel HTTPS).
 */
export interface AsaasWebhookCheckoutPayload {
  id: string;
  status?: string | null;
  link?: string | null;
  externalReference?: string | null;
  customer?: string | null;
}

export interface AsaasWebhookBody {
  id: string;
  event: AsaasWebhookEventType | string;
  payment?: AsaasWebhookPaymentPayload;
  checkout?: AsaasWebhookCheckoutPayload;
  subscription?: AsaasWebhookSubscriptionPayload;
}

export const ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER = 'asaas-access-token';
