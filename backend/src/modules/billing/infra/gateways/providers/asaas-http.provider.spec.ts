import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ConfigService } from '@nestjs/config';
import { z } from 'zod';

import {
  ASAAS_CLIENT_ERROR_REASON,
  ASAAS_NETWORK_ERROR_REASON,
  ASAAS_SERVER_ERROR_REASON,
  ASAAS_TIMEOUT_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import {
  AsaasProviderError,
  classifyAsaasHttpStatus,
  createHttpError,
  createNetworkError,
  extractAsaasErrorMessage,
} from '~/modules/billing/infra/gateways/providers/asaas-http.errors';
import {
  buildCreatePaymentPayload,
  buildCreateSubscriptionPayload,
  buildSplitPayload,
  buildUpdateSplitPayload,
  centsToAsaasDecimal,
  mapAsaasPaymentResponse,
  mapAsaasSubscriptionResponse,
  sanitizeLogPayload,
  serializeForLog,
} from '~/modules/billing/infra/gateways/providers/asaas-http.mapper';
import { AsaasHttpProvider } from '~/modules/billing/infra/gateways/providers/asaas-http.provider';

const contractsDir = join(process.cwd(), 'test/contracts/asaas');

function loadContract<T>(filename: string): T {
  return JSON.parse(readFileSync(join(contractsDir, filename), 'utf8')) as T;
}

function buildConfigServiceStub(): ConfigService {
  const values: Record<string, string> = {
    ASAAS_BASE_URL: 'https://sandbox.asaas.com/api/v3',
    ASAAS_CHECKOUT_BASE_URL: 'https://sandbox.asaas.com',
    ASAAS_API_KEY: 'test-asaas-api-key',
  };

  return {
    getOrThrow: (key: string) => values[key],
  } as ConfigService;
}

describe('asaas-http.mapper', () => {
  it('converts cents to Asaas decimal values', () => {
    expect(centsToAsaasDecimal(9990)).toBe(99.9);
    expect(centsToAsaasDecimal(4990)).toBe(49.9);
  });

  it('omits split when split input is empty or undefined', () => {
    expect(buildSplitPayload(undefined)).toBeUndefined();
    expect(buildSplitPayload([])).toBeUndefined();

    const subscriptionPayload = buildCreateSubscriptionPayload({
      customerId: 'cus_000000000001',
      billingType: 'PIX',
      valueCents: 9990,
      nextDueDate: '2026-09-13',
      split: [],
    });

    expect(subscriptionPayload).not.toHaveProperty('split');

    const paymentPayload = buildCreatePaymentPayload({
      customerId: 'cus_000000000001',
      billingType: 'PIX',
      valueCents: 4990,
      dueDate: '2026-08-20',
      split: undefined,
    });

    expect(paymentPayload).not.toHaveProperty('split');
  });

  it('builds subscription payload without card token fields', () => {
    const payload = buildCreateSubscriptionPayload({
      customerId: 'cus_000000000001',
      billingType: 'CREDIT_CARD',
      valueCents: 9990,
      nextDueDate: '2026-09-13',
      description: 'Mensalidade Guia Comercial',
      externalReference: 'est_11111111-1111-4111-8111-111111111111',
    });

    expect(payload).toEqual({
      customer: 'cus_000000000001',
      billingType: 'CREDIT_CARD',
      value: 99.9,
      cycle: 'MONTHLY',
      nextDueDate: '2026-09-13',
      description: 'Mensalidade Guia Comercial',
      externalReference: 'est_11111111-1111-4111-8111-111111111111',
    });

    const cardTokenField = 'creditCard' + 'Token';
    const payerIpField = 'remote' + 'Ip';
    expect(payload).not.toHaveProperty(cardTokenField);
    expect(payload).not.toHaveProperty(payerIpField);
  });

  it('builds payment payload matching pix-with-split contract fixture', () => {
    const fixture = loadContract<{
      request: Record<string, unknown>;
    }>('create-payment-pix-with-split.json');

    const payload = buildCreatePaymentPayload({
      customerId: String(fixture.request.customer),
      billingType: 'PIX',
      valueCents: 4990,
      dueDate: '2026-08-20',
      description: String(fixture.request.description),
      externalReference: String(fixture.request.externalReference),
      split: [
        {
          walletId: 'wal_000000000001',
          percentualValue: 10,
        },
      ],
    });

    expect(payload).toEqual(fixture.request);
  });

  it('returns empty object for update split when split is empty', () => {
    expect(buildUpdateSplitPayload([])).toEqual({});
  });

  it('maps subscription and payment responses from contract fixtures', () => {
    const subscriptionFixture = loadContract<{ response: Record<string, unknown> }>(
      'create-subscription-credit-card.json',
    );
    const paymentFixture = loadContract<{ response: Record<string, unknown> }>(
      'create-payment-pix-with-split.json',
    );

    expect(mapAsaasSubscriptionResponse(subscriptionFixture.response)).toEqual({
      id: 'sub_000000000001',
      customerId: 'cus_000000000001',
      billingType: 'CREDIT_CARD',
      valueCents: 9990,
      cycle: 'MONTHLY',
      status: 'ACTIVE',
      nextDueDate: '2026-09-13',
    });

    expect(mapAsaasPaymentResponse(paymentFixture.response)).toEqual({
      id: 'pay_000000000001',
      customerId: 'cus_000000000001',
      billingType: 'PIX',
      valueCents: 4990,
      status: 'PENDING',
      dueDate: '2026-08-20',
      invoiceUrl: 'https://sandbox.asaas.com/i/000000000001',
    });
  });

  it('redacts sensitive fields and never logs access tokens', () => {
    const cardTokenKey = 'creditCard' + 'Token';

    const sanitized = sanitizeLogPayload({
      access_token: 'secret-key',
      [cardTokenKey]: 'tok_secret',
      creditCard: { number: '4111111111111111', ccv: '123' },
      message: 'validation failed',
    });

    expect(sanitized).toEqual({
      access_token: '[redacted]',
      [cardTokenKey]: '[redacted]',
      creditCard: '[redacted]',
      message: 'validation failed',
    });

    const serialized = serializeForLog({
      access_token: 'secret-key',
      errors: [{ description: 'invalid customer' }],
    });

    expect(serialized).not.toContain('secret-key');
    expect(serialized).toContain('invalid customer');
  });
});

describe('asaas-http.errors', () => {
  it('classifies 4xx as permanent client errors', () => {
    expect(classifyAsaasHttpStatus(400)).toEqual({
      reason: ASAAS_CLIENT_ERROR_REASON,
      retryable: false,
    });
    expect(classifyAsaasHttpStatus(404)).toEqual({
      reason: ASAAS_CLIENT_ERROR_REASON,
      retryable: false,
    });
  });

  it('classifies 5xx as retryable server errors', () => {
    expect(classifyAsaasHttpStatus(500)).toEqual({
      reason: ASAAS_SERVER_ERROR_REASON,
      retryable: true,
    });
  });

  it('maps timeout aborts to ASAAS_TIMEOUT', () => {
    const error = createNetworkError(
      Object.assign(new Error('Aborted'), { name: 'AbortError' }),
    );

    expect(error.reason).toBe(ASAAS_TIMEOUT_REASON);
    expect(error.retryable).toBe(true);
  });

  it('maps generic network failures to ASAAS_NETWORK_ERROR', () => {
    const error = createNetworkError(new Error('fetch failed'));

    expect(error.reason).toBe(ASAAS_NETWORK_ERROR_REASON);
    expect(error.retryable).toBe(true);
  });

  it('extracts Asaas validation messages from error payloads', () => {
    expect(
      extractAsaasErrorMessage({
        errors: [{ description: 'Customer not found' }],
      }),
    ).toBe('Customer not found');

    const httpError = createHttpError(400, 'Customer not found');
    expect(httpError.reason).toBe(ASAAS_CLIENT_ERROR_REASON);
    expect(httpError.retryable).toBe(false);
    expect(httpError.statusCode).toBe(400);
  });
});

describe('AsaasHttpProvider (contract fixtures)', () => {
  const configService = buildConfigServiceStub();

  /** Legacy fixture captured with card token fields the product no longer sends. */
  function subscriptionPayloadSentToday(fixtureRequest: Record<string, unknown>) {
    const cardTokenField = 'creditCard' + 'Token';
    const payerIpField = 'remote' + 'Ip';
    const { [cardTokenField]: _token, [payerIpField]: _ip, ...rest } =
      fixtureRequest;
    return rest;
  }

  it('creates subscription using fixture response', async () => {
    const fixture = loadContract<{
      request: Record<string, unknown>;
      response: Record<string, unknown>;
    }>('create-subscription-credit-card.json');

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        access_token: 'test-asaas-api-key',
      });
      expect(JSON.parse(String(init?.body))).toEqual(
        subscriptionPayloadSentToday(fixture.request),
      );

      return new Response(JSON.stringify(fixture.response), { status: 200 });
    });

    const provider = new AsaasHttpProvider(configService, fetchMock);

    const result = await provider.createSubscription({
      customerId: 'cus_000000000001',
      billingType: 'CREDIT_CARD',
      valueCents: 9990,
      nextDueDate: '2026-09-13',
      description: 'Mensalidade Guia Comercial',
      externalReference: 'est_11111111-1111-4111-8111-111111111111',
    });

    expect(result.id).toBe('sub_000000000001');
    expect(result.valueCents).toBe(9990);
  });

  it('gets subscription mapping ACTIVE, EXPIRED and INACTIVE statuses', async () => {
    const statuses = ['ACTIVE', 'EXPIRED', 'INACTIVE'] as const;

    for (const status of statuses) {
      const fetchMock = vi.fn(async () =>
        new Response(
          JSON.stringify({
            id: 'sub_000000000001',
            status,
            value: 99.9,
            nextDueDate: '2026-09-13',
          }),
          { status: 200 },
        ),
      );

      const provider = new AsaasHttpProvider(configService, fetchMock);
      const result = await provider.getSubscription('sub_000000000001');

      expect(result?.status).toBe(status);
      expect(fetchMock).toHaveBeenCalledWith(
        'https://sandbox.asaas.com/api/v3/subscriptions/sub_000000000001',
        expect.objectContaining({ method: 'GET' }),
      );
    }
  });

  it('returns null when subscription is not found', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: 'Not found' }), { status: 404 }),
    );

    const provider = new AsaasHttpProvider(configService, fetchMock);

    await expect(provider.getSubscription('sub_missing')).resolves.toBeNull();
  });

  it('creates payment with split from fixture', async () => {
    const fixture = loadContract<{
      request: Record<string, unknown>;
      response: Record<string, unknown>;
    }>('create-payment-pix-with-split.json');

    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(fixture.response), { status: 200 }),
    );

    const provider = new AsaasHttpProvider(configService, fetchMock);

    const result = await provider.createPayment({
      customerId: 'cus_000000000001',
      billingType: 'PIX',
      valueCents: 4990,
      dueDate: '2026-08-20',
      description: 'Serviço avulso — Destaque na vitrine',
      externalReference: 'svc_22222222-2222-4222-8222-222222222222',
      split: [{ walletId: 'wal_000000000001', percentualValue: 10 }],
    });

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual(
      fixture.request,
    );
    expect(result.status).toBe('PENDING');
  });

  it('throws retryable error on 503 responses', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: 'Service unavailable' }), {
        status: 503,
      }),
    );

    const provider = new AsaasHttpProvider(configService, fetchMock);

    await expect(
      provider.ensureCustomer({
        name: 'João',
        email: 'joao@example.com',
      }),
    ).rejects.toMatchObject({
      reason: ASAAS_SERVER_ERROR_REASON,
      retryable: true,
      statusCode: 503,
    } satisfies Partial<AsaasProviderError>);
  });

  it('lists customer payments aggregating paginated responses without GET body', async () => {
    const fixture = loadContract<{
      query: {
        customerId: string;
        paymentDateGe: string;
        paymentDateLe?: string;
      };
      pages: Array<{
        request: { query: Record<string, string> };
        response: Record<string, unknown>;
      }>;
    }>('payments-list.json');

    let callIndex = 0;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.method).toBe('GET');
      expect(init?.body).toBeUndefined();

      const page = fixture.pages[callIndex];
      const parsedUrl = new URL(url);

      expect(parsedUrl.pathname).toBe('/api/v3/payments');
      expect(Object.fromEntries(parsedUrl.searchParams.entries())).toEqual(
        page.request.query,
      );

      callIndex += 1;
      return new Response(JSON.stringify(page.response), { status: 200 });
    });

    const provider = new AsaasHttpProvider(configService, fetchMock);

    const result = await provider.listCustomerPayments(fixture.query);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result).toEqual([
      {
        id: 'pay_000000000001',
        customerId: 'cus_000000000001',
        subscriptionId: 'sub_000000000001',
        value: 99.9,
        billingType: 'CREDIT_CARD',
        status: 'RECEIVED',
        paymentDate: '2026-07-15',
        checkoutSessionId: null,
        clientPaymentDate: null,
        confirmedDate: null,
        split: [
          {
            walletId: 'wal_000000000001',
            percentualValue: 10,
            totalValue: 9.99,
          },
        ],
      },
      {
        id: 'pay_000000000002',
        customerId: 'cus_000000000001',
        subscriptionId: null,
        value: 49.9,
        billingType: 'PIX',
        status: 'CONFIRMED',
        paymentDate: '2026-08-01',
        checkoutSessionId: null,
        clientPaymentDate: null,
        confirmedDate: null,
        split: [
          {
            walletId: 'wal_000000000001',
            percentualValue: 10,
            totalValue: 4.99,
          },
        ],
      },
    ]);
  });
});

describe('AsaasHttpProvider checkout (contract fixtures)', () => {
  const configService = buildConfigServiceStub();

  const checkoutContract = loadContract<{
    cases: Record<
      string,
      {
        request: Record<string, unknown>;
        response: { status: number; body: Record<string, unknown> };
      }
    >;
  }>('checkout-create.json');

  const errorsContract = loadContract<{
    cases: Record<
      string,
      {
        request: Record<string, unknown>;
        response: { status: number; body: Record<string, unknown> };
      }
    >;
  }>('checkout-create-errors.json');

  const cancelContract = loadContract<{
    cases: Record<string, { response: { status: number; body: unknown } }>;
  }>('checkout-read-and-cancel.json');

  const recurrentCase = checkoutContract.cases.recurrentCreditCardWithSplit;
  const detachedCase = checkoutContract.cases.detachedCreditCardWithSplit;
  const cancelCase = cancelContract.cases.cancelIsPostToCancelSubresource;

  const callbackFor = (sessionId: string) => ({
    successUrl: `https://saopaulo.exemplo.com.br/assinaturas/checkout/sucesso?session=${sessionId}`,
    cancelUrl: `https://saopaulo.exemplo.com.br/assinaturas/checkout/cancelado?session=${sessionId}`,
    expiredUrl: `https://saopaulo.exemplo.com.br/assinaturas/checkout/expirado?session=${sessionId}`,
  });

  // `strictObject` é obrigatório aqui: o Asaas ignora campos desconhecidos em
  // silêncio (retorna 200), então um erro de digitação no payload só é
  // detectado por um schema estrito.
  const splitRequestSchema = z.strictObject({
    walletId: z.string(),
    percentageValue: z.number(),
  });

  const createCheckoutRequestSchema = z.strictObject({
    billingTypes: z.array(z.enum(['CREDIT_CARD', 'PIX'])).min(1),
    chargeTypes: z.array(z.enum(['DETACHED', 'RECURRENT'])).min(1),
    minutesToExpire: z.number().int().min(10).max(1440),
    callback: z.strictObject({
      successUrl: z.string(),
      cancelUrl: z.string(),
      expiredUrl: z.string().optional(),
    }),
    items: z
      .array(
        z.strictObject({
          name: z.string(),
          description: z.string(),
          quantity: z.literal(1),
          value: z.number(),
        }),
      )
      .min(1),
    // Opcional, não ausente: nós paramos de enviar `customer` em 2026-08-14,
    // mas as fixtures do spike foram capturadas com ele e continuam sendo
    // validadas por este mesmo schema. Ver `checkout-customer-omission.json`.
    customer: z.string().optional(),
    subscription: z
      .strictObject({ cycle: z.literal('MONTHLY'), nextDueDate: z.string() })
      .optional(),
    externalReference: z.string(),
    splits: z.array(splitRequestSchema).min(1).optional(),
  });

  const checkoutResponseSchema = z.strictObject({
    id: z.string(),
    link: z.string(),
    status: z.string(),
    minutesToExpire: z.number(),
    externalReference: z.string(),
    billingTypes: z.array(z.enum(['CREDIT_CARD', 'PIX'])),
    chargeTypes: z.array(z.enum(['DETACHED', 'RECURRENT'])),
    callback: z.strictObject({
      successUrl: z.string(),
      cancelUrl: z.string(),
      expiredUrl: z.string().nullish(),
    }),
    items: z.array(
      z.strictObject({
        name: z.string(),
        description: z.string(),
        externalReference: z.string().nullable(),
        quantity: z.number(),
        value: z.number(),
      }),
    ),
    subscription: z
      .strictObject({
        cycle: z.literal('MONTHLY'),
        nextDueDate: z.string(),
        endDate: z.string().nullable(),
      })
      .nullable(),
    installment: z.null(),
    // A resposta ecoa `split` no singular, enquanto o request usa `splits`.
    split: z
      .array(
        z.strictObject({
          walletId: z.string(),
          fixedValue: z.number().nullable(),
          percentageValue: z.number(),
          totalFixedValue: z.number().nullable(),
        }),
      )
      .nullable(),
    customer: z.string(),
    customerData: z.null().optional(),
  });

  function mockFetch(
    handler: (url: string, init?: RequestInit) => Promise<Response>,
  ) {
    return vi.fn((input: string | Request | URL, init?: RequestInit) =>
      handler(String(input), init),
    );
  }

  function respondWith(body: unknown, status = 200) {
    return mockFetch(async () => new Response(JSON.stringify(body), { status }));
  }

  function sentBody(fetchMock: ReturnType<typeof mockFetch>): unknown {
    return JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
  }

  /**
   * As fixtures do spike (2026-08-13) trazem `customer`, campo que deixamos de
   * enviar na decisão de 2026-08-14. Elas ficam intactas como registro do que
   * foi medido, e a comparação desconta o único campo que paramos de mandar.
   */
  function asSentToday(fixtureRequest: Record<string, unknown>) {
    const { customer: _customer, ...rest } = fixtureRequest;
    return rest;
  }

  it('posts the recurrent creation payload accepted by the fixture', async () => {
    const fetchMock = mockFetch(async (url, init) => {
      expect(url).toBe('https://sandbox.asaas.com/api/v3/checkouts');
      expect(init?.method).toBe('POST');
      expect(init?.headers).toMatchObject({
        access_token: 'test-asaas-api-key',
      });

      return new Response(JSON.stringify(recurrentCase.response.body), {
        status: 200,
      });
    });

    const provider = new AsaasHttpProvider(configService, fetchMock);

    const result = await provider.createCheckout({
      externalReference: '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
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
      callback: callbackFor('8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
      subscription: { cycle: 'MONTHLY', nextDueDate: '2026-09-15' },
      splits: [
        {
          walletId: 'f0e1d2c3-b4a5-4968-8778-0a1b2c3d4e5f',
          percentageValue: 10,
        },
      ],
    });

    const sent = sentBody(fetchMock);

    expect(createCheckoutRequestSchema.parse(sent)).toEqual(
      createCheckoutRequestSchema.parse(asSentToday(recurrentCase.request)),
    );
    expect(sent).toEqual(asSentToday(recurrentCase.request));
    expect(result).toEqual({
      id: 'c31865d6-3b16-4287-b029-557f15c75b9f',
      link: 'https://sandbox.asaas.com/checkoutSession/show/c31865d6-3b16-4287-b029-557f15c75b9f',
      status: 'ACTIVE',
    });
  });

  it('posts the detached creation payload without the subscription object', async () => {
    const fetchMock = respondWith(detachedCase.response.body);
    const provider = new AsaasHttpProvider(configService, fetchMock);

    const result = await provider.createCheckout({
      externalReference: '7b2c3d4e-5f60-4a71-8b82-93c4d5e6f708',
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
      callback: callbackFor('7b2c3d4e-5f60-4a71-8b82-93c4d5e6f708'),
      splits: [
        {
          walletId: 'f0e1d2c3-b4a5-4968-8778-0a1b2c3d4e5f',
          percentageValue: 10,
        },
      ],
    });

    const sent = sentBody(fetchMock);

    expect(createCheckoutRequestSchema.parse(sent)).toEqual(
      createCheckoutRequestSchema.parse(asSentToday(detachedCase.request)),
    );
    expect(sent).toEqual(asSentToday(detachedCase.request));
    expect(result.status).toBe('ACTIVE');
  });

  it('omits the splits key when the city has no franchisee wallet', async () => {
    const fetchMock = respondWith(
      errorsContract.cases.callbackHttpPublicHost.response.body,
    );
    const provider = new AsaasHttpProvider(configService, fetchMock);

    await provider.createCheckout({
      externalReference: '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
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
      callback: callbackFor('8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
      subscription: { cycle: 'MONTHLY', nextDueDate: '2026-09-15' },
    });

    const rawBody = String(fetchMock.mock.calls[0]?.[1]?.body);

    expect(rawBody).not.toContain('splits');
    expect(createCheckoutRequestSchema.parse(sentBody(fetchMock))).not.toHaveProperty(
      'splits',
    );
  });

  it('rejects the payloads the sandbox answered with 400', () => {
    // Prova que o schema estrito tem dente: o Asaas responde 400 a estes
    // payloads, e o schema precisa reprovar os mesmos antes de sair da máquina.
    expect(() =>
      createCheckoutRequestSchema.parse(
        errorsContract.cases.splitWithPercentualValue.request,
      ),
    ).toThrow(/percentageValue/);

    expect(() =>
      createCheckoutRequestSchema.parse(
        errorsContract.cases.callbackWithoutCancelUrl.request,
      ),
    ).toThrow(/cancelUrl/);

    expect(() =>
      createCheckoutRequestSchema.parse({
        ...errorsContract.cases.callbackHttpPublicHost.request,
        campoQueNaoExiste: 'ignorado em silencio pelo Asaas',
      }),
    ).toThrow(/campoQueNaoExiste/);
  });

  it('locks the creation response shape recorded in the spike', () => {
    for (const body of [
      recurrentCase.response.body,
      detachedCase.response.body,
    ]) {
      expect(() => checkoutResponseSchema.parse(body)).not.toThrow();
      expect(body).not.toHaveProperty('expirationDate');
      expect(body).not.toHaveProperty('splits');
    }
  });

  it('cancels through POST on the /cancel subresource, never DELETE', async () => {
    const fetchMock = mockFetch(async (url, init) => {
      expect(url).toBe(
        'https://sandbox.asaas.com/api/v3/checkouts/b187a0e4-5aa3-4789-8e15-442f90b7c593/cancel',
      );
      expect(init?.method).toBe('POST');

      return new Response(JSON.stringify(cancelCase.response.body), {
        status: 200,
      });
    });

    const provider = new AsaasHttpProvider(configService, fetchMock);

    await expect(
      provider.cancelCheckout('b187a0e4-5aa3-4789-8e15-442f90b7c593'),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]?.method).not.toBe('DELETE');
  });

  it('surfaces the Asaas validation message when the split field name is wrong', async () => {
    const fetchMock = respondWith(
      errorsContract.cases.splitWithPercentualValue.response.body,
      400,
    );
    const provider = new AsaasHttpProvider(configService, fetchMock);

    await expect(
      provider.createCheckout({
        externalReference: '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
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
        callback: callbackFor('8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
        subscription: { cycle: 'MONTHLY', nextDueDate: '2026-09-15' },
      }),
    ).rejects.toMatchObject({
      reason: ASAAS_CLIENT_ERROR_REASON,
      retryable: false,
      statusCode: 400,
      message:
        'Um dos campos fixedValue, percentageValue, totalFixedValue deve ser informado.',
    } satisfies Partial<AsaasProviderError>);
  });
});

describe('envValidationSchema billing vars', () => {
  const validEnv = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://app:app@localhost:5432/guia_comercial',
    JWT_ACCESS_SECRET: 'x'.repeat(32),
    REDIS_URL: 'redis://localhost:6379',
    CORS_ORIGINS: 'http://localhost:3000',
    GOOGLE_CLIENT_ID: 'test-google-client-id.apps.googleusercontent.com',
    ASAAS_BASE_URL: 'https://sandbox.asaas.com/api/v3',
    ASAAS_CHECKOUT_BASE_URL: 'https://sandbox.asaas.com',
    ASAAS_API_KEY: 'key',
    ASAAS_WEBHOOK_TOKEN: 'token',
    APP_PUBLIC_BASE_DOMAIN: 'exemplo.com.br',
    OPENAI_API_KEY: 'test-openai-key',
    IMAGE_PROVIDER: 'openai',
  };

  async function validate(env: Record<string, unknown>) {
    const { envValidationSchema } = await import(
      '~/core/config/env.validation'
    );

    return envValidationSchema.validate(env);
  }

  it('rejects boot when ASAAS_BASE_URL is missing', async () => {
    const { ASAAS_BASE_URL: _omitted, ...env } = validEnv;

    const { error } = await validate(env);

    expect(error?.message).toContain('ASAAS_BASE_URL');
  });

  it.each(['ASAAS_CHECKOUT_BASE_URL', 'APP_PUBLIC_BASE_DOMAIN'])(
    'rejects boot naming %s when it is missing',
    async (key) => {
      const env: Record<string, unknown> = { ...validEnv };
      delete env[key];

      const { error } = await validate(env);

      expect(error?.message).toContain(key);
    },
  );

  it('defaults BILLING_TRIAL_DAYS, BILLING_GRACE_DAYS and the checkout expiration', async () => {
    const { value, error } = await validate(validEnv);

    expect(error).toBeUndefined();
    expect(value.BILLING_TRIAL_DAYS).toBe(15);
    expect(value.BILLING_GRACE_DAYS).toBe(10);
    expect(value.BILLING_CHECKOUT_EXPIRATION_MINUTES).toBe(60);
    expect(value.BILLING_VITRINE_GATE_ENABLED).toBe(false);
    expect(value.BILLING_RECONCILE_LOOKBACK_DAYS).toBe(35);
    expect(value.BILLING_RECONCILE_MAX_LOOKUPS).toBe(200);
  });

  it.each([9, 1441])(
    'rejects BILLING_CHECKOUT_EXPIRATION_MINUTES outside the Asaas range (%s)',
    async (minutes) => {
      const { error } = await validate({
        ...validEnv,
        BILLING_CHECKOUT_EXPIRATION_MINUTES: minutes,
      });

      expect(error?.message).toContain('BILLING_CHECKOUT_EXPIRATION_MINUTES');
    },
  );
});
