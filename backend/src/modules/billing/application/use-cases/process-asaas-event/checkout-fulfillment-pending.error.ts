import { CHECKOUT_FULFILLMENT_PENDING_REASON } from '~/modules/billing/domain/billing-reason-codes';

export interface CheckoutFulfillmentPendingContext {
  asaasPaymentId: string;
  asaasCheckoutId: string;
  checkoutSessionId: string;
}

/**
 * Cobrança de uma assinatura que ainda não existe localmente, mas cuja sessão de
 * checkout está aberta: só falta o `SUBSCRIPTION_CREATED` chegar.
 *
 * Não é anomalia — é o caminho **medido** em 14/08/2026, com o `PAYMENT_CREATED`
 * entregue 6 segundos antes do `SUBSCRIPTION_CREATED` mesmo com
 * `sendType=SEQUENTIALLY`. Por isso o evento é devolvido à fila em vez de
 * descartado: sem o retry, a fatura e a comissão dessa cobrança se perderiam.
 *
 * O teto é o da própria fila: 5 tentativas com backoff exponencial
 * (`DEFAULT_JOB_OPTIONS`). Esgotadas, o evento fica `FAILED` no ledger
 * `webhook_events` com esta mensagem em `last_error`, e a fila segue.
 */
export class CheckoutFulfillmentPendingError extends Error {
  readonly reason = CHECKOUT_FULFILLMENT_PENDING_REASON;
  readonly retryable = true;
  readonly context: CheckoutFulfillmentPendingContext;

  constructor(context: CheckoutFulfillmentPendingContext) {
    super(
      `${CHECKOUT_FULFILLMENT_PENDING_REASON}: ${JSON.stringify(context)}`,
    );
    this.name = 'CheckoutFulfillmentPendingError';
    this.context = context;
  }
}
