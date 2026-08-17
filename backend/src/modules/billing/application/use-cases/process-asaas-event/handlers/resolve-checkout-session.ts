import type { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ResolvedCheckoutSession {
  session: CheckoutSession;
  /**
   * True when the primary anchor missed and the session was only found by
   * `externalReference` — the caller should log it, because it means the
   * session was left without its `asaas_checkout_id`.
   */
  healed: boolean;
}

/**
 * Âncoras que um evento carrega. Os eventos `CHECKOUT_*` preenchem as duas; os
 * de assinatura e cobrança só a primeira, e passam `externalReference: null` —
 * medido em 14/08/2026, o campo não propaga para esses objetos.
 */
export interface CheckoutSessionAnchors {
  asaasCheckoutId: string;
  externalReference: string | null;
}

/**
 * Resolves the local session behind an Asaas event, using the two anchors that
 * survive: `asaas_checkout_id` first, then `externalReference`.
 *
 * The fallback is not redundancy for its own sake. The session is persisted
 * `PENDING` *before* the Asaas call, and its `asaas_checkout_id` is only written
 * *after* — so a crash or database blip between those two steps leaves a payable
 * checkout at Asaas that the primary anchor can never match. Without the
 * fallback that becomes a paid customer who is never provisioned, and since
 * matching by Asaas customer no longer exists (the payer only becomes a customer
 * on the hosted page) there would be nothing underneath it.
 *
 * Caminho único de resolução para as três famílias de evento. Quem chega sem a
 * segunda âncora (`SUBSCRIPTION_CREATED`, `PAYMENT_*`) passa `null` e para no
 * guard abaixo: para esses, uma sessão sem `asaas_checkout_id` persistido é
 * irrecuperável pelo dado do próprio evento, e o chamador registra `error`.
 */
export async function resolveCheckoutSession(
  repository: CheckoutSessionRepository,
  anchors: CheckoutSessionAnchors,
): Promise<ResolvedCheckoutSession | null> {
  const byCheckoutId = await repository.findByAsaasCheckoutId(
    anchors.asaasCheckoutId,
  );

  if (byCheckoutId) {
    return { session: byCheckoutId, healed: false };
  }

  // `externalReference` carries `checkout_sessions.id`. It is external input, so
  // it is only used as a lookup key once it is shaped like our own identifier.
  if (
    !anchors.externalReference ||
    !UUID_PATTERN.test(anchors.externalReference)
  ) {
    return null;
  }

  const byExternalReference = await repository.findById(
    anchors.externalReference,
  );

  if (!byExternalReference) {
    return null;
  }

  // Write back the anchor that went missing, so later events for this session
  // match on the primary path.
  byExternalReference.attachAsaasCheckout({
    asaasCheckoutId: anchors.asaasCheckoutId,
    checkoutUrl: byExternalReference.checkoutUrl,
  });

  return { session: byExternalReference, healed: true };
}
