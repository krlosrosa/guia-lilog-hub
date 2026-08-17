import { z } from 'zod';

import { SUBSCRIPTION_CREATED_EVENT } from '~/modules/billing/application/gateways/asaas-webhook.types';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

/**
 * ÚNICO TRADUTOR do payload `SUBSCRIPTION_CREATED` do Asaas.
 *
 * Irmão do `CheckoutSessionAcl`, com a mesma disciplina: puro, estático, sem
 * I/O e sem exceções — payload inesperado vira `{ ok: false, reason }` para o
 * chamador registrar e ignorar. Nenhuma outra camada lê `body.subscription`.
 *
 * ## Origem do contrato
 *
 * Envelope **medido** em 14/08/2026 com pagamento de ponta a ponta no sandbox:
 * `test/contracts/asaas/checkout-webhook-envelopes.json`, caso
 * `subscriptionCreated`. Três achados dessa captura moldam este tradutor:
 *
 * 1. `checkoutSession` está presente e é a **única** âncora. `externalReference`
 *    chega `null` — não propaga do checkout para a assinatura. Por isso o
 *    caminho de cura por `externalReference` da task 7.0 não tem equivalente
 *    aqui, e o campo sequer é traduzido: ler um valor que é sempre nulo só
 *    criaria a ilusão de uma segunda via.
 * 2. `creditCard` traz bandeira e final mascarados. O **token do cartão é
 *    ignorado de propósito**: guardá-lo reintroduz gestão de cartão, que é
 *    justamente o que o checkout hospedado elimina.
 * 3. `nextDueDate` volta um ciclo à frente do que enviamos (mandamos 15/09, a
 *    primeira cobrança ficou em 15/09 e a assinatura voltou 15/10). É a próxima
 *    cobrança de verdade, então é gravada como veio — sem eco do valor enviado
 *    e sem recálculo local.
 *
 * ## Campos deliberadamente descartados
 *
 * - `value`: o preço já foi congelado na sessão local na criação do checkout.
 *   Reler do webhook abriria uma segunda fonte de verdade para dinheiro, num
 *   dado que vem de fora.
 * - `split`: comissão é sempre recalculada a partir do split efetivo do
 *   `PAYMENT_*`, nunca do objeto de assinatura.
 * - `cycle`, `status`, `description`, `fine`, `interest`,
 *   `sendPaymentByPostalService`: sem uso de negócio local; o ciclo é sempre
 *   mensal por decisão da própria criação do checkout.
 * - `dateCreated`, `object`, `deleted`, `paymentLink`: metadados de entrega.
 *
 * Campos desconhecidos são descartados sem erro, como a documentação do Asaas
 * exige ("A aplicação deve ignorar campos desconhecidos").
 */

export const SUBSCRIPTION_PAYLOAD_MISSING_REASON =
  'SUBSCRIPTION_PAYLOAD_MISSING' as const;
export const SUBSCRIPTION_PAYLOAD_INVALID_REASON =
  'SUBSCRIPTION_PAYLOAD_INVALID' as const;

export type SubscriptionWebhookTranslationReason =
  | typeof SUBSCRIPTION_PAYLOAD_MISSING_REASON
  | typeof SUBSCRIPTION_PAYLOAD_INVALID_REASON;

/** Bandeira e final do cartão. Nunca o token, nunca o número completo. */
export interface AsaasCardFingerprint {
  brand: string | null;
  last4: string | null;
}

export interface SubscriptionCreatedWebhookEvent {
  eventType: typeof SUBSCRIPTION_CREATED_EVENT;
  /** Id do evento no Asaas, só para correlação em log. */
  asaasEventId: string | null;
  asaasSubscriptionId: string;
  /** Âncora única: casa com `checkout_sessions.asaas_checkout_id`. */
  asaasCheckoutId: string | null;
  /** Auditoria: o `cus_*` criado pelo pagador na página hospedada. Nunca âncora. */
  asaasCustomerId: string | null;
  billingType: BillingType;
  nextDueDate: Date | null;
  card: AsaasCardFingerprint;
}

export type SubscriptionWebhookTranslation =
  | { ok: true; event: SubscriptionCreatedWebhookEvent }
  | { ok: false; reason: SubscriptionWebhookTranslationReason };

/** Limite de `subscriptions.card_brand`. */
const CARD_BRAND_MAX_LENGTH = 50;
/** Limite de `subscriptions.card_last4`. */
const CARD_LAST4_LENGTH = 4;
const DATE_ONLY_LENGTH = 10;

const CreditCardSchema = z.object({
  creditCardNumber: z.string().nullish(),
  creditCardBrand: z.string().nullish(),
});

/**
 * `z.object` e não `z.strictObject`: o payload de produção tolera chaves
 * desconhecidas — quem é estrito é a fixture de contrato.
 */
const SubscriptionPayloadSchema = z.object({
  id: z.string().min(1),
  customer: z.string().nullish(),
  checkoutSession: z.string().nullish(),
  billingType: z.string().nullish(),
  nextDueDate: z.string().nullish(),
  creditCard: CreditCardSchema.nullish(),
});

const SubscriptionEnvelopeSchema = z.object({
  id: z.string().min(1).nullish(),
  subscription: SubscriptionPayloadSchema,
});

/** Tradutor único do payload externo — ver o cabeçalho deste arquivo. */
export class AsaasSubscriptionAcl {
  /** `body` chega como `unknown`: o payload é externo e nada garante o shape. */
  static toSubscriptionCreatedEvent(
    body: unknown,
  ): SubscriptionWebhookTranslation {
    const parsed = SubscriptionEnvelopeSchema.safeParse(body);

    if (!parsed.success) {
      return { ok: false, reason: reasonFor(body) };
    }

    const { id, subscription } = parsed.data;

    return {
      ok: true,
      event: {
        eventType: SUBSCRIPTION_CREATED_EVENT,
        asaasEventId: id ?? null,
        asaasSubscriptionId: subscription.id,
        asaasCheckoutId: subscription.checkoutSession ?? null,
        asaasCustomerId: subscription.customer ?? null,
        billingType: normalizeBillingType(subscription.billingType),
        nextDueDate: parseDateOnly(subscription.nextDueDate),
        card: toCardFingerprint(subscription.creditCard),
      },
    };
  }
}

/**
 * Distingue "veio um evento de assinatura sem o objeto `subscription`"
 * (contrato quebrado) de "o objeto veio, mas com campo obrigatório inválido".
 */
function reasonFor(body: unknown): SubscriptionWebhookTranslationReason {
  if (
    typeof body !== 'object' ||
    body === null ||
    !('subscription' in body) ||
    (body as { subscription?: unknown }).subscription === null ||
    (body as { subscription?: unknown }).subscription === undefined
  ) {
    return SUBSCRIPTION_PAYLOAD_MISSING_REASON;
  }

  return SUBSCRIPTION_PAYLOAD_INVALID_REASON;
}

/**
 * `BOLETO` e qualquer valor inesperado caem em PIX, o mesmo default do
 * `PaymentContextResolver`: o domínio local só conhece dois meios.
 */
function normalizeBillingType(value: string | null | undefined): BillingType {
  return value === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX';
}

function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(`${value.slice(0, DATE_ONLY_LENGTH)}T00:00:00.000Z`);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * O Asaas já manda o número mascarado, mas o corte para os 4 últimos dígitos é
 * defensivo: `card_last4` é `varchar(4)` e um PAN completo jamais pode entrar no
 * banco, nem por mudança de contrato do lado deles.
 */
function toCardFingerprint(
  creditCard: { creditCardNumber?: string | null; creditCardBrand?: string | null } | null | undefined,
): AsaasCardFingerprint {
  if (!creditCard) {
    return { brand: null, last4: null };
  }

  const digits = (creditCard.creditCardNumber ?? '').replace(/\D/g, '');
  const brand = (creditCard.creditCardBrand ?? '').trim();

  return {
    brand: brand ? brand.slice(0, CARD_BRAND_MAX_LENGTH) : null,
    last4: digits ? digits.slice(-CARD_LAST4_LENGTH) : null,
  };
}
