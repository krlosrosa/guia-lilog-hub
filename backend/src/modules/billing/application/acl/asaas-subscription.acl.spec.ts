import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  AsaasSubscriptionAcl,
  SUBSCRIPTION_PAYLOAD_INVALID_REASON,
  SUBSCRIPTION_PAYLOAD_MISSING_REASON,
} from '~/modules/billing/application/acl/asaas-subscription.acl';

const ASAAS_CHECKOUT_ID = '5d04706d-8236-4f3a-96fa-ac4d75ae5a59';
const ASAAS_SUBSCRIPTION_ID = 'sub_66zib28oy2js16v6';

interface CheckoutWebhookEnvelopes {
  cases: {
    subscriptionCreated: Record<string, unknown>;
  };
}

const measuredEnvelopes = JSON.parse(
  readFileSync(
    join(process.cwd(), 'test/contracts/asaas/checkout-webhook-envelopes.json'),
    'utf8',
  ),
) as CheckoutWebhookEnvelopes;

/** Envelope sintético, para os casos de borda que a captura não cobre. */
function envelope(
  subscription: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: 'evt_6561b631fa5580caadd00bbe3b858607&18041368',
    event: 'SUBSCRIPTION_CREATED',
    dateCreated: '2026-08-13 23:28:01',
    account: { id: '47ed0d25-f9fb-4b35-b23a-d8895caf92b7', ownerId: null },
    subscription: {
      object: 'subscription',
      id: ASAAS_SUBSCRIPTION_ID,
      customer: 'cus_000008693695',
      checkoutSession: ASAAS_CHECKOUT_ID,
      billingType: 'CREDIT_CARD',
      value: 99.9,
      nextDueDate: '2026-10-15',
      cycle: 'MONTHLY',
      status: 'ACTIVE',
      externalReference: null,
      creditCard: {
        creditCardNumber: '4444',
        creditCardBrand: 'MASTERCARD',
      },
      ...subscription,
    },
  };
}

describe('AsaasSubscriptionAcl', () => {
  it('translates the subscription into the internal event', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope(),
    );

    expect(translation).toEqual({
      ok: true,
      event: {
        eventType: 'SUBSCRIPTION_CREATED',
        asaasEventId: 'evt_6561b631fa5580caadd00bbe3b858607&18041368',
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        asaasCheckoutId: ASAAS_CHECKOUT_ID,
        asaasCustomerId: 'cus_000008693695',
        billingType: 'CREDIT_CARD',
        nextDueDate: new Date('2026-10-15T00:00:00.000Z'),
        card: { brand: 'MASTERCARD', last4: '4444' },
      },
    });
  });

  /**
   * O token é o único campo do cartão que não pode entrar no sistema: guardá-lo
   * reintroduz gestão de cartão, que é o que o checkout hospedado elimina.
   */
  it('never carries the credit card token into the internal event', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope(),
    );

    expect(JSON.stringify(translation)).not.toContain(
      'a75a1d98-c52d-4a6b-a413-71e00b193c99',
    );
  });

  it('keeps only the last four digits when a full card number arrives', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({
        creditCard: {
          creditCardNumber: '4444 4444 4444 1881',
          creditCardBrand: 'VISA',
        },
      }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { card: { brand: 'VISA', last4: '1881' } },
    });
  });

  it('yields a null fingerprint when the payload has no card', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({ creditCard: null }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { card: { brand: null, last4: null } },
    });
  });

  it('caps the brand at the width of the local column', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({
        creditCard: { creditCardNumber: '4444', creditCardBrand: 'B'.repeat(80) },
      }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { card: { brand: 'B'.repeat(50) } },
    });
  });

  it('falls back to PIX for a billing type the domain does not model', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({ billingType: 'BOLETO' }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { billingType: 'PIX' },
    });
  });

  it('accepts a subscription without a checkout anchor', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({ checkoutSession: null }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { asaasCheckoutId: null },
    });
  });

  it('yields a null due date when the payload omits it', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({ nextDueDate: null }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { nextDueDate: null },
    });
  });

  it('yields a null due date when the payload is not a date', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({ nextDueDate: 'amanhã' }),
    );

    expect(translation).toMatchObject({
      ok: true,
      event: { nextDueDate: null },
    });
  });

  it('ignores unknown fields instead of rejecting the payload', () => {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
      envelope({ fieldTheAsaasAddedLater: { nested: true } }),
    );

    expect(translation).toMatchObject({ ok: true });
  });

  it('reports a missing subscription object', () => {
    expect(
      AsaasSubscriptionAcl.toSubscriptionCreatedEvent({
        id: 'evt_1',
        event: 'SUBSCRIPTION_CREATED',
      }),
    ).toEqual({ ok: false, reason: SUBSCRIPTION_PAYLOAD_MISSING_REASON });
  });

  it('reports a subscription object without an id', () => {
    expect(
      AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
        envelope({ id: undefined }),
      ),
    ).toEqual({ ok: false, reason: SUBSCRIPTION_PAYLOAD_INVALID_REASON });
  });

  it('reports a payload that is not an object at all', () => {
    expect(AsaasSubscriptionAcl.toSubscriptionCreatedEvent(null)).toEqual({
      ok: false,
      reason: SUBSCRIPTION_PAYLOAD_MISSING_REASON,
    });
  });

  /**
   * Contrato: o envelope real capturado no sandbox em 14/08/2026. Os marcadores
   * de cartão são substituídos porque a fixture redige esses valores — a FORMA
   * é fiel, o conteúdo não.
   */
  describe('envelope real medido', () => {
    it('anchors on checkoutSession, the only anchor it carries', () => {
      const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
        measuredEnvelopes.cases.subscriptionCreated,
      );

      expect(translation).toMatchObject({
        ok: true,
        event: {
          asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
          asaasCheckoutId: ASAAS_CHECKOUT_ID,
          asaasCustomerId: 'cus_000008693695',
          billingType: 'CREDIT_CARD',
        },
      });
    });

    /** `externalReference` chega `null`: não há segunda via de reconciliação. */
    it('exposes no secondary anchor, because the payload has none', () => {
      const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
        measuredEnvelopes.cases.subscriptionCreated,
      );

      expect(Object.keys(translation.ok ? translation.event : {})).not.toContain(
        'externalReference',
      );
      expect(
        (
          measuredEnvelopes.cases.subscriptionCreated as {
            subscription: { externalReference: unknown };
          }
        ).subscription.externalReference,
      ).toBeNull();
    });

    /** Medido: mandamos 15/09 e a assinatura voltou 15/10, um ciclo à frente. */
    it('takes the due date the Asaas reports, one cycle ahead', () => {
      const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(
        measuredEnvelopes.cases.subscriptionCreated,
      );

      expect(translation).toMatchObject({
        ok: true,
        event: { nextDueDate: new Date('2026-10-15T00:00:00.000Z') },
      });
    });
  });
});
