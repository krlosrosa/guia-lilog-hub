import { z } from 'zod';

import type { AsaasCheckoutWebhookEventType } from '~/modules/billing/application/gateways/asaas-webhook.types';

/**
 * ÚNICO TRADUTOR dos payloads `CHECKOUT_*` do Asaas.
 *
 * Nenhuma outra camada lê `body.checkout`: handlers e use cases recebem apenas
 * o tipo interno `CheckoutWebhookEvent` produzido aqui. Puro e estático — sem
 * I/O, sem dependência de framework e sem exceções: um payload inesperado vira
 * `{ ok: false, reason }` para o chamador registrar e ignorar.
 *
 * ## Origem do contrato
 *
 * O envelope (`{ id, event, dateCreated, account, checkout }`) está **medido**:
 * `test/contracts/asaas/checkout-webhook-envelopes.json` traz os envelopes reais
 * de `CHECKOUT_CREATED` e `CHECKOUT_PAID` capturados do sandbox em 14/08/2026,
 * com pagamento concluído na página hospedada. O contrato presumido a partir da
 * documentação bateu campo a campo, sem necessidade de correção.
 *
 * Um ponto divergiu da documentação, a favor: `checkout.externalReference` **é
 * enviado**, embora o exemplo oficial o omita. É o que torna utilizável o
 * caminho de recuperação por `externalReference` (ver `resolve-checkout-session`).
 * Atenção: esse campo **não** propaga para os objetos `subscription`/`payment`,
 * onde chega `null` — lá a única âncora é `checkoutSession`.
 *
 * ## Campos deliberadamente descartados
 *
 * - `link`, `minutesToExpire`, `billingTypes`, `chargeTypes`, `callback`,
 *   `items`, `installment`, `subscription`: já congelados na sessão local no
 *   momento da criação; reler do webhook só criaria uma segunda fonte de verdade.
 * - `split`: comissão é sempre recalculada a partir do split efetivo do
 *   `PAYMENT_*` (techspec §Vínculo). Além disso o webhook de checkout usa
 *   `percentualValue`, enquanto a criação usa `percentageValue` — mais um motivo
 *   para não reaproveitar esse array.
 * - `customerData`: dados pessoais do pagador digitados na página hospedada —
 *   não entram no nosso banco (LGPD). Só o identificador `customer` é traduzido,
 *   e como **trilha de auditoria, nunca como âncora**: o port não expõe busca por
 *   cliente porque o pagador só vira cliente Asaas preenchendo a página.
 * - `account`, `dateCreated`: metadados de entrega, sem uso de negócio.
 *
 * Campos desconhecidos são descartados sem erro, como a própria documentação do
 * Asaas exige ("A aplicação deve ignorar campos desconhecidos").
 */

export const CHECKOUT_PAYLOAD_MISSING_REASON = 'CHECKOUT_PAYLOAD_MISSING' as const;
export const CHECKOUT_PAYLOAD_INVALID_REASON = 'CHECKOUT_PAYLOAD_INVALID' as const;

export type CheckoutWebhookTranslationReason =
  | typeof CHECKOUT_PAYLOAD_MISSING_REASON
  | typeof CHECKOUT_PAYLOAD_INVALID_REASON;

interface CheckoutWebhookEventBase {
  /** Id do evento no Asaas, só para correlação em log. */
  asaasEventId: string | null;
  /** Âncora primária: casa com `checkout_sessions.asaas_checkout_id`. */
  asaasCheckoutId: string;
  asaasCheckoutStatus: string | null;
  /** Âncora secundária (`checkout_sessions.id`). Medido como presente de fato. */
  externalReference: string | null;
  /** Auditoria: o `cus_*` que o pagador criou na página hospedada. Nunca âncora. */
  asaasCustomerId: string | null;
}

export interface CheckoutPaidWebhookEvent extends CheckoutWebhookEventBase {
  eventType: 'CHECKOUT_PAID';
}

export interface CheckoutLifecycleWebhookEvent extends CheckoutWebhookEventBase {
  eventType: 'CHECKOUT_CANCELED' | 'CHECKOUT_EXPIRED';
}

export type CheckoutWebhookEvent =
  | CheckoutPaidWebhookEvent
  | CheckoutLifecycleWebhookEvent;

export type CheckoutWebhookTranslation =
  | { ok: true; event: CheckoutWebhookEvent }
  | { ok: false; reason: CheckoutWebhookTranslationReason };

/**
 * `z.object` (e não `z.strictObject`) é intencional: o DTO de produção tolera
 * chaves desconhecidas — quem é estrito é a fixture de contrato.
 */
const CheckoutPayloadSchema = z.object({
  id: z.string().min(1),
  status: z.string().nullish(),
  externalReference: z.string().nullish(),
  customer: z.string().nullish(),
});

const CheckoutEnvelopeSchema = z.object({
  id: z.string().min(1).nullish(),
  checkout: CheckoutPayloadSchema,
});

/** Tradutor único do payload externo — ver o cabeçalho deste arquivo. */
export class CheckoutSessionAcl {
  /** `body` chega como `unknown`: o payload é externo e nada garante o shape. */
  static toCheckoutWebhookEvent(
    eventType: AsaasCheckoutWebhookEventType,
    body: unknown,
  ): CheckoutWebhookTranslation {
    const parsed = CheckoutEnvelopeSchema.safeParse(body);

    if (!parsed.success) {
      return { ok: false, reason: reasonFor(body) };
    }

    const { id, checkout } = parsed.data;

    return {
      ok: true,
      event: {
        eventType,
        asaasEventId: id ?? null,
        asaasCheckoutId: checkout.id,
        asaasCheckoutStatus: checkout.status ?? null,
        externalReference: checkout.externalReference ?? null,
        asaasCustomerId: checkout.customer ?? null,
      },
    };
  }
}

/**
 * Distingue "o Asaas mandou um evento de checkout sem o objeto checkout"
 * (contrato quebrado) de "o objeto veio, mas com campo obrigatório inválido".
 */
function reasonFor(body: unknown): CheckoutWebhookTranslationReason {
  if (
    typeof body !== 'object' ||
    body === null ||
    !('checkout' in body) ||
    (body as { checkout?: unknown }).checkout === null ||
    (body as { checkout?: unknown }).checkout === undefined
  ) {
    return CHECKOUT_PAYLOAD_MISSING_REASON;
  }

  return CHECKOUT_PAYLOAD_INVALID_REASON;
}
