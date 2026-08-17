import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { CreateCheckoutInput, ListCustomerPaymentsQuery } from '~/modules/billing/application/gateways/providers/asaas.types';
import {
  buildCheckoutCallbackPayload,
  buildCheckoutFallbackLink,
  buildCheckoutSplitPayload,
  buildCreateCheckoutPayload,
  buildListCustomerPaymentsQueryParams,
  buildListPaymentsQueryParams,
  centsToAsaasDecimal,
  mapAsaasCheckoutResponse,
  mapAsaasPaymentListItem,
  mapAsaasPaymentListResponse,
} from '~/modules/billing/infra/gateways/providers/asaas-http.mapper';

interface CheckoutCase {
  request: Record<string, unknown>;
  response: { status: number; body: Record<string, unknown> };
}

interface CheckoutCreateContract {
  cases: {
    recurrentCreditCardWithSplit: CheckoutCase;
    detachedCreditCardWithSplit: CheckoutCase;
  };
}

const contractsDir = join(process.cwd(), 'test/contracts/asaas');

const checkoutContract = JSON.parse(
  readFileSync(join(contractsDir, 'checkout-create.json'), 'utf8'),
) as CheckoutCreateContract;

const paymentsListContract = JSON.parse(
  readFileSync(join(contractsDir, 'payments-list.json'), 'utf8'),
) as {
  query: ListCustomerPaymentsQuery;
  pages: Array<{
    request: { query: Record<string, string> };
    response: Record<string, unknown>;
  }>;
};

const recurrentCase = checkoutContract.cases.recurrentCreditCardWithSplit;
const detachedCase = checkoutContract.cases.detachedCreditCardWithSplit;

const RECURRENT_SESSION_ID = '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const DETACHED_SESSION_ID = '7b2c3d4e-5f60-4a71-8b82-93c4d5e6f708';
const WALLET_ID = 'f0e1d2c3-b4a5-4968-8778-0a1b2c3d4e5f';
const CHECKOUT_BASE_URL = 'https://sandbox.asaas.com';

function callbackFor(sessionId: string) {
  const base = 'https://saopaulo.exemplo.com.br/assinaturas/checkout';

  return {
    successUrl: `${base}/sucesso?session=${sessionId}`,
    cancelUrl: `${base}/cancelado?session=${sessionId}`,
    expiredUrl: `${base}/expirado?session=${sessionId}`,
  };
}

function recurrentInput(
  overrides: Partial<CreateCheckoutInput> = {},
): CreateCheckoutInput {
  return {
    externalReference: RECURRENT_SESSION_ID,
    billingTypes: ['CREDIT_CARD'],
    chargeTypes: ['RECURRENT'],
    minutesToExpire: 60,
    items: [
      {
        name: 'Mensalidade Guia Comercial',
        description: 'Plano base mensal',
        valueCents: 9990,
      },
    ],
    callback: callbackFor(RECURRENT_SESSION_ID),
    subscription: { cycle: 'MONTHLY', nextDueDate: '2026-09-15' },
    splits: [{ walletId: WALLET_ID, percentageValue: 10 }],
    ...overrides,
  };
}

/**
 * The spike fixtures were captured on 2026-08-13, when the checkout still
 * referenced an existing Asaas customer. The 2026-08-14 decision dropped that
 * field entirely (see `checkout-customer-omission.json`), so the fixtures stay
 * untouched as the record of what was actually measured, and the comparison
 * drops the one field we deliberately stopped sending.
 */
function asSentToday(fixtureRequest: Record<string, unknown>) {
  const { customer: _customer, ...rest } = fixtureRequest;
  return rest;
}

describe('buildCreateCheckoutPayload', () => {
  it('matches the recurrent credit-card fixture request', () => {
    expect(buildCreateCheckoutPayload(recurrentInput())).toEqual(
      asSentToday(recurrentCase.request),
    );
  });

  it('matches the detached credit-card fixture request', () => {
    const payload = buildCreateCheckoutPayload({
      externalReference: DETACHED_SESSION_ID,
      billingTypes: ['CREDIT_CARD'],
      chargeTypes: ['DETACHED'],
      minutesToExpire: 60,
      items: [
        {
          name: 'Impulsionamento de anuncio',
          description: 'Servico avulso',
          valueCents: 4990,
        },
      ],
      callback: callbackFor(DETACHED_SESSION_ID),
      splits: [{ walletId: WALLET_ID, percentageValue: 10 }],
    });

    expect(payload).toEqual(asSentToday(detachedCase.request));
    expect(payload).not.toHaveProperty('subscription');
  });

  it('sends chargeTypes and billingTypes as plural arrays', () => {
    const payload = buildCreateCheckoutPayload(recurrentInput());

    expect(payload.chargeTypes).toEqual(['RECURRENT']);
    expect(payload.billingTypes).toEqual(['CREDIT_CARD']);
    expect(payload).not.toHaveProperty('chargeType');
    expect(payload).not.toHaveProperty('billingType');
  });

  /**
   * Asaas rejects partial payer data, so the only compliant way to keep it off
   * our side is to send neither field. Measured in
   * `test/contracts/asaas/checkout-customer-omission.json`.
   */
  it('sends no payer identification at all', () => {
    const payload = buildCreateCheckoutPayload(recurrentInput());

    expect(payload).not.toHaveProperty('customer');
    expect(payload).not.toHaveProperty('customerData');
  });

  it('converts item values from cents to Asaas decimals', () => {
    expect(centsToAsaasDecimal(9990)).toBe(99.9);
    expect(centsToAsaasDecimal(4990)).toBe(49.9);
    expect(centsToAsaasDecimal(100)).toBe(1);
    expect(centsToAsaasDecimal(1)).toBe(0.01);

    const payload = buildCreateCheckoutPayload(
      recurrentInput({
        items: [{ name: 'Item', description: 'Descricao', valueCents: 12345 }],
      }),
    );

    expect(payload.items).toEqual([
      {
        name: 'Item',
        description: 'Descricao',
        quantity: 1,
        value: 123.45,
      },
    ]);
  });

  const emptySplitCases: Array<[string, CreateCheckoutInput['splits']]> = [
    ['undefined', undefined],
    ['empty array', []],
  ];

  it.each(emptySplitCases)('omits the splits key entirely when split is %s', (_label, splits) => {
    const payload = buildCreateCheckoutPayload(recurrentInput({ splits }));

    expect(payload).not.toHaveProperty('splits');
    expect(Object.keys(payload)).not.toContain('splits');
    expect(JSON.stringify(payload)).not.toContain('splits');
  });

  it('names the split percentage percentageValue, never percentualValue', () => {
    const serialized = JSON.stringify(
      buildCreateCheckoutPayload(recurrentInput()),
    );

    expect(serialized).toContain('"percentageValue":10');
    expect(serialized).not.toContain('percentualValue');
    expect(buildCheckoutSplitPayload([{ walletId: WALLET_ID, percentageValue: 10 }])).toEqual([
      { walletId: WALLET_ID, percentageValue: 10 },
    ]);
  });

  it('omits the optional expiredUrl and keeps the required callback urls', () => {
    const callback = buildCheckoutCallbackPayload({
      successUrl: 'https://exemplo.com.br/sucesso',
      cancelUrl: 'https://exemplo.com.br/cancelado',
    });

    expect(callback).toEqual({
      successUrl: 'https://exemplo.com.br/sucesso',
      cancelUrl: 'https://exemplo.com.br/cancelado',
    });
    expect(callback).not.toHaveProperty('expiredUrl');
  });

  it('does not send imageBase64 for items', () => {
    const payload = buildCreateCheckoutPayload(recurrentInput());

    expect(JSON.stringify(payload)).not.toContain('imageBase64');
  });
});

describe('mapAsaasCheckoutResponse', () => {
  it('persists the link returned by the creation as-is', () => {
    expect(
      mapAsaasCheckoutResponse(recurrentCase.response.body, CHECKOUT_BASE_URL),
    ).toEqual({
      id: 'c31865d6-3b16-4287-b029-557f15c75b9f',
      link: 'https://sandbox.asaas.com/checkoutSession/show/c31865d6-3b16-4287-b029-557f15c75b9f',
      status: 'ACTIVE',
    });
  });

  const missingLinkCases: Array<[string, unknown]> = [
    ['null', null],
    ['empty string', ''],
    ['absent', undefined],
  ];

  it.each(missingLinkCases)('falls back to the configured base url when link is %s', (_label, link) => {
    const body = { ...recurrentCase.response.body, link };

    expect(mapAsaasCheckoutResponse(body, `${CHECKOUT_BASE_URL}/`).link).toBe(
      'https://sandbox.asaas.com/checkoutSession/show/c31865d6-3b16-4287-b029-557f15c75b9f',
    );
  });

  it('builds the fallback link with the id as a path segment', () => {
    expect(buildCheckoutFallbackLink(CHECKOUT_BASE_URL, 'abc-123')).toBe(
      'https://sandbox.asaas.com/checkoutSession/show/abc-123',
    );
  });
});

describe('listCustomerPayments mapper', () => {
  it('builds query params with paymentDate range and pagination', () => {
    const { query, pages } = paymentsListContract;

    expect(buildListCustomerPaymentsQueryParams(query, 0)).toEqual(
      pages[0].request.query,
    );
    expect(buildListCustomerPaymentsQueryParams(query, 100)).toEqual(
      pages[1].request.query,
    );
  });

  it('includes billingType when provided', () => {
    expect(
      buildListCustomerPaymentsQueryParams(
        {
          customerId: 'cus_000000000001',
          paymentDateGe: '2025-08-14',
          billingType: 'PIX',
        },
        0,
      ),
    ).toMatchObject({
      customer: 'cus_000000000001',
      'paymentDate[ge]': '2025-08-14',
      billingType: 'PIX',
      limit: '100',
      offset: '0',
    });
  });

  it('maps payment list items preserving split fields', () => {
    const payment = paymentsListContract.pages[0].response.data[0] as Record<
      string,
      unknown
    >;

    expect(mapAsaasPaymentListItem(payment)).toEqual({
      id: 'pay_000000000001',
      customerId: 'cus_000000000001',
      subscriptionId: 'sub_000000000001',
      checkoutSessionId: null,
      value: 99.9,
      billingType: 'CREDIT_CARD',
      status: 'RECEIVED',
      paymentDate: '2026-07-15',
      confirmedDate: null,
      clientPaymentDate: null,
      split: [
        {
          walletId: 'wal_000000000001',
          percentualValue: 10,
          totalValue: 9.99,
        },
      ],
    });
  });

  it('maps paginated response with hasMore flag', () => {
    const firstPage = mapAsaasPaymentListResponse(
      paymentsListContract.pages[0].response,
    );
    const secondPage = mapAsaasPaymentListResponse(
      paymentsListContract.pages[1].response,
    );

    expect(firstPage.hasMore).toBe(true);
    expect(firstPage.items).toHaveLength(1);
    expect(secondPage.hasMore).toBe(false);
    expect(secondPage.items[0]).toMatchObject({
      id: 'pay_000000000002',
      subscriptionId: null,
      status: 'CONFIRMED',
      split: [{ walletId: 'wal_000000000001', percentualValue: 10, totalValue: 4.99 }],
    });
  });

  it('maps confirmedDate and clientPaymentDate from payment list payload', () => {
    expect(
      mapAsaasPaymentListItem({
        id: 'pay_confirmed',
        customer: 'cus_1',
        subscription: null,
        checkoutSession: 'checkout_1',
        value: 99.9,
        billingType: 'CREDIT_CARD',
        status: 'CONFIRMED',
        paymentDate: null,
        confirmedDate: '2026-08-14',
        clientPaymentDate: '2026-08-14',
        split: [],
      }),
    ).toMatchObject({
      status: 'CONFIRMED',
      paymentDate: null,
      confirmedDate: '2026-08-14',
      clientPaymentDate: '2026-08-14',
      checkoutSessionId: 'checkout_1',
    });
  });

  it('builds list payments query with dateCreated when requested', () => {
    expect(
      buildListPaymentsQueryParams(
        {
          paymentDateGe: '2026-08-01',
          paymentDateLe: '2026-08-14',
          status: 'CONFIRMED',
          dateFilter: 'dateCreated',
        },
        0,
      ),
    ).toMatchObject({
      'dateCreated[ge]': '2026-08-01',
      'dateCreated[le]': '2026-08-14',
      status: 'CONFIRMED',
    });
  });
});
