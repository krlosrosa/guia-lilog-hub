import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CHECKOUT_PAYLOAD_INVALID_REASON,
  CHECKOUT_PAYLOAD_MISSING_REASON,
  CheckoutSessionAcl,
} from '~/modules/billing/application/acl/checkout-session.acl';

const ASAAS_CHECKOUT_ID = '2bd251f0-09b2-44ff-8a0c-a5cb29e5bbda';

interface CheckoutWebhookEnvelopes {
  cases: {
    checkoutCreated: Record<string, unknown>;
    checkoutPaid: Record<string, unknown>;
  };
}

const measuredEnvelopes = JSON.parse(
  readFileSync(
    join(process.cwd(), 'test/contracts/asaas/checkout-webhook-envelopes.json'),
    'utf8',
  ),
) as CheckoutWebhookEnvelopes;

/**
 * Envelope montado a partir do exemplo publicado pelo Asaas em "Eventos para
 * Checkout", usado para os casos de borda sintéticos (campo ausente, tipo
 * errado, chave desconhecida). O envelope REAL medido é exercitado no bloco
 * "envelope real medido" abaixo.
 */
function presumedEnvelope(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: 'evt_37260be8159d4472b4458d3de13efc2d',
    event: 'CHECKOUT_PAID',
    dateCreated: '2024-10-31 18:07:47',
    account: {
      id: '47ed0d25-f9fb-4b35-b23a-d8895caf92b7',
      ownerId: null,
    },
    checkout: {
      id: ASAAS_CHECKOUT_ID,
      link: null,
      status: 'PAID',
      minutesToExpire: 10,
      billingTypes: ['CREDIT_CARD'],
      chargeTypes: ['RECURRENT'],
      callback: {
        cancelUrl: 'https://curitiba.exemplo.com.br/assinaturas/checkout/cancelado',
        successUrl: 'https://curitiba.exemplo.com.br/assinaturas/checkout/sucesso',
        expiredUrl: 'https://curitiba.exemplo.com.br/assinaturas/checkout/expirado',
      },
      items: [
        { name: 'Mensalidade', description: 'Plano base', quantity: 1, value: 99.9 },
      ],
      subscription: { cycle: 'MONTHLY', nextDueDate: '2026-09-15T03:00:00Z', endDate: null },
      installment: null,
      split: [
        {
          walletId: 'f0e1d2c3-b4a5-4968-8778-0a1b2c3d4e5f',
          fixedValue: null,
          percentualValue: 10,
          totalFixedValue: null,
        },
      ],
      customer: 'cus_000000018936',
      customerData: null,
    },
    ...overrides,
  };
}

/**
 * Trava o tradutor contra o envelope REAL capturado do sandbox em 14/08/2026,
 * com pagamento concluído na página hospedada. Enquanto os casos sintéticos
 * provam o tratamento de borda, este prova que o contrato presumido bate com o
 * que o Asaas de fato envia.
 */
describe('CheckoutSessionAcl — envelope real medido', () => {
  it('traduz o CHECKOUT_PAID real, com externalReference presente e customer nulo', () => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      measuredEnvelopes.cases.checkoutPaid,
    );

    expect(result).toEqual({
      ok: true,
      event: {
        eventType: 'CHECKOUT_PAID',
        asaasEventId: 'evt_20f793f686aa4783d486a40e3c6b91d1&18041369',
        asaasCheckoutId: '5d04706d-8236-4f3a-96fa-ac4d75ae5a59',
        asaasCheckoutStatus: 'PAID',
        // Presente na realidade, ao contrário do exemplo da documentação: é o
        // que torna utilizável o caminho de recuperação da task 7.0.
        externalReference: 'ed91e88d-4c1c-455c-b91d-ed11dae30a13',
        // Nulo porque não enviamos pagador algum na criação.
        asaasCustomerId: null,
      },
    });
  });

  it('traduz o CHECKOUT_CREATED real sem quebrar em nenhum campo novo', () => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      measuredEnvelopes.cases.checkoutCreated,
    );

    expect(result.ok).toBe(true);
    expect(result.ok && result.event.asaasCheckoutStatus).toBe('ACTIVE');
  });
});

describe('CheckoutSessionAcl', () => {
  it('translates CHECKOUT_PAID into the internal event anchored on checkout.id', () => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      presumedEnvelope(),
    );

    expect(result).toEqual({
      ok: true,
      event: {
        eventType: 'CHECKOUT_PAID',
        asaasEventId: 'evt_37260be8159d4472b4458d3de13efc2d',
        asaasCheckoutId: ASAAS_CHECKOUT_ID,
        asaasCheckoutStatus: 'PAID',
        externalReference: null,
        asaasCustomerId: 'cus_000000018936',
      },
    });
  });

  it.each(['CHECKOUT_CANCELED', 'CHECKOUT_EXPIRED'] as const)(
    'translates %s keeping the event type as the discriminator',
    (eventType) => {
      const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
        eventType,
        presumedEnvelope({ event: eventType }),
      );

      expect(result.ok).toBe(true);
      expect(result.ok && result.event.eventType).toBe(eventType);
    },
  );

  it('reads externalReference when the payload carries it', () => {
    const envelope = presumedEnvelope();
    (envelope.checkout as Record<string, unknown>).externalReference =
      '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      envelope,
    );

    expect(result.ok && result.event.externalReference).toBe(
      '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    );
  });

  it('tolerates unknown fields without throwing', () => {
    const envelope = presumedEnvelope({ campoNovoNoEnvelope: { nested: true } });
    (envelope.checkout as Record<string, unknown>).campoNovoNoCheckout = [1, 2, 3];

    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      envelope,
    );

    expect(result.ok).toBe(true);
    expect(result.ok && result.event.asaasCheckoutId).toBe(ASAAS_CHECKOUT_ID);
  });

  it('drops split, customerData and the commercial payload of the checkout', () => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      presumedEnvelope(),
    );

    const translated = result.ok ? result.event : {};

    expect(Object.keys(translated).sort()).toEqual([
      'asaasCheckoutId',
      'asaasCheckoutStatus',
      'asaasCustomerId',
      'asaasEventId',
      'eventType',
      'externalReference',
    ]);
  });

  it('defaults optional identifiers to null instead of undefined', () => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent('CHECKOUT_EXPIRED', {
      event: 'CHECKOUT_EXPIRED',
      checkout: { id: ASAAS_CHECKOUT_ID },
    });

    expect(result).toEqual({
      ok: true,
      event: {
        eventType: 'CHECKOUT_EXPIRED',
        asaasEventId: null,
        asaasCheckoutId: ASAAS_CHECKOUT_ID,
        asaasCheckoutStatus: null,
        externalReference: null,
        asaasCustomerId: null,
      },
    });
  });

  it.each([
    ['no checkout object', { id: 'evt_1', event: 'CHECKOUT_PAID' }],
    ['a null checkout', { id: 'evt_1', event: 'CHECKOUT_PAID', checkout: null }],
    ['a non-object payload', 'CHECKOUT_PAID'],
    ['a null payload', null],
  ])('reports %s as a missing payload', (_label, body) => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent(
      'CHECKOUT_PAID',
      body,
    );

    expect(result).toEqual({
      ok: false,
      reason: CHECKOUT_PAYLOAD_MISSING_REASON,
    });
  });

  it.each([
    ['missing', {}],
    ['empty', { id: '' }],
    ['not a string', { id: 42 }],
  ])('reports a checkout id that is %s as an invalid payload', (_label, checkout) => {
    const result = CheckoutSessionAcl.toCheckoutWebhookEvent('CHECKOUT_PAID', {
      id: 'evt_1',
      event: 'CHECKOUT_PAID',
      checkout,
    });

    expect(result).toEqual({
      ok: false,
      reason: CHECKOUT_PAYLOAD_INVALID_REASON,
    });
  });
});
