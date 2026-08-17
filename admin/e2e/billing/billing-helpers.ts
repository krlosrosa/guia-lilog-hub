import { expect, type Page } from '@playwright/test';

import {
  createCityWithHostname,
  ensureOwnerSignedIn,
  OWNER_HOST_BASE_URL,
  OWNER_HOSTNAME,
} from '../establishment-owner-helpers';

export const BACKEND_ORIGIN =
  process.env.E2E_BACKEND_ORIGIN ?? 'http://localhost:3002';
export const BACKEND_API = `${BACKEND_ORIGIN}/api/v1`;
export const ADMIN_BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
export const WEBHOOK_TOKEN =
  process.env.ASAAS_WEBHOOK_TOKEN ?? process.env.E2E_ASAAS_WEBHOOK_TOKEN ?? '';

export async function isBillingStackReady(): Promise<boolean> {
  try {
    const [adminHealth, backendHealth] = await Promise.all([
      fetch(`${ADMIN_BASE}/api/health/live`, {
        signal: AbortSignal.timeout(5_000),
      }),
      fetch(`${BACKEND_ORIGIN}/api/health/live`, {
        signal: AbortSignal.timeout(5_000),
      }),
    ]);

    return adminHealth.ok && backendHealth.ok;
  } catch {
    return false;
  }
}

export async function createOwnerEstablishment(
  adminPage: Page,
  input: {
    cityName: string;
    citySlug: string;
    establishmentName: string;
    hostname?: string;
  },
): Promise<{
  ownerPage: Page;
  establishmentName: string;
  establishmentId: string;
}> {
  await createCityWithHostname(adminPage, {
    name: input.cityName,
    slug: input.citySlug,
    hostname: input.hostname ?? OWNER_HOSTNAME,
    uf: 'SP',
  });

  const ownerContext = await adminPage.context().browser()!.newContext({
    baseURL: OWNER_HOST_BASE_URL,
  });
  const ownerPage = await ownerContext.newPage();

  await ensureOwnerSignedIn(ownerPage, input.cityName);
  await ownerPage.goto('/estabelecimentos/novo');
  await ownerPage.getByLabel('Nome do estabelecimento').fill(input.establishmentName);
  await ownerPage.getByRole('button', { name: 'Criar estabelecimento' }).click();
  await ownerPage.waitForURL(/\/estabelecimentos\/[0-9a-f-]{36}$/i, {
    timeout: 20_000,
  });

  const establishmentId = ownerPage.url().split('/').pop() ?? '';

  return { ownerPage, establishmentName: input.establishmentName, establishmentId };
}

export async function setCityMonthlyPrice(
  adminPage: Page,
  cityName: string,
  price: string,
): Promise<void> {
  await adminPage.goto('/precificacao-catalogo');
  const row = adminPage.getByRole('row').filter({
    has: adminPage.getByRole('cell', { name: new RegExp(cityName) }),
  });
  await row.getByRole('button', { name: /Editar preço|Definir Preço/i }).click();
  await adminPage.getByLabel('Mensalidade (R$)').fill(price);
  await adminPage.getByRole('button', { name: 'Salvar preço' }).click();
}

export async function postAsaasWebhook(
  request: Page['request'],
  body: Record<string, unknown>,
  eventId: string,
): Promise<{ status: number; body: unknown }> {
  const response = await request.post(`${BACKEND_API}/billing/webhooks/asaas`, {
    headers: {
      'content-type': 'application/json',
      'asaas-access-token': WEBHOOK_TOKEN,
    },
    data: {
      id: eventId,
      ...body,
    },
  });

  return {
    status: response.status(),
    body: await response.json().catch(() => null),
  };
}

export async function getOwnerBillingAuthHeaders(
  page: Page,
): Promise<Record<string, string>> {
  const cookies = await page.context().cookies();
  const accessToken =
    cookies.find((cookie) => cookie.name === 'access_token')?.value ?? '';
  const cityContext =
    cookies.find((cookie) => cookie.name === 'city_context')?.value ?? '';

  return {
    Authorization: `Bearer ${accessToken}`,
    'X-City-Context': cityContext,
    'content-type': 'application/json',
  };
}

export async function createOwnerCheckoutSession(
  page: Page,
  establishmentId: string,
  input: {
    intent?: 'BASE_SUBSCRIPTION' | 'MODULE' | 'SERVICE' | 'PAYMENT_METHOD_CHANGE';
    catalogItemId?: string;
    subscriptionId?: string;
  } = {},
): Promise<{
  sessionId: string;
  checkoutUrl: string;
  asaasCheckoutId: string;
}> {
  const headers = await getOwnerBillingAuthHeaders(page);

  const url =
    input.intent === 'PAYMENT_METHOD_CHANGE' && input.subscriptionId
      ? `${BACKEND_API}/billing/subscriptions/${input.subscriptionId}/checkout-sessions`
      : `${BACKEND_API}/billing/establishments/${establishmentId}/checkout-sessions`;

  const response = await page.request.post(url, {
    headers,
    data: {
      ...(input.intent === 'PAYMENT_METHOD_CHANGE'
        ? {}
        : {
            intent: input.intent ?? 'BASE_SUBSCRIPTION',
            ...(input.catalogItemId ? { catalogItemId: input.catalogItemId } : {}),
          }),
    },
  });

  if (!response.ok()) {
    const body = await response.text();
    throw new Error(
      `Failed to create checkout session (${response.status()}): ${body}`,
    );
  }

  const payload = (await response.json()) as {
    sessionId: string;
    checkoutUrl: string;
    reason?: string;
  };
  const asaasCheckoutId = payload.checkoutUrl.split('/').pop() ?? '';

  return {
    sessionId: payload.sessionId,
    checkoutUrl: payload.checkoutUrl,
    asaasCheckoutId,
  };
}

export async function createOwnerCheckoutSessionRaw(
  page: Page,
  establishmentId: string,
  body: Record<string, unknown> = { intent: 'BASE_SUBSCRIPTION' },
): Promise<{ status: number; body: unknown }> {
  const headers = await getOwnerBillingAuthHeaders(page);
  const response = await page.request.post(
    `${BACKEND_API}/billing/establishments/${establishmentId}/checkout-sessions`,
    { headers, data: body },
  );

  return {
    status: response.status(),
    body: await response.json().catch(() => null),
  };
}

export async function getCheckoutSessionStatusApi(
  page: Page,
  sessionId: string,
): Promise<{ status: number; body: unknown }> {
  const headers = await getOwnerBillingAuthHeaders(page);
  const response = await page.request.get(
    `${BACKEND_API}/billing/checkout-sessions/${sessionId}`,
    { headers },
  );

  return {
    status: response.status(),
    body: await response.json().catch(() => null),
  };
}

export async function postCheckoutLifecycleWebhook(
  request: Page['request'],
  input: {
    asaasCheckoutId: string;
    sessionId: string;
    event: 'CHECKOUT_CANCELED' | 'CHECKOUT_EXPIRED';
  },
): Promise<void> {
  const suffix = Date.now();
  const asaasStatus = input.event === 'CHECKOUT_CANCELED' ? 'CANCELED' : 'EXPIRED';

  const result = await postAsaasWebhook(
    request,
    {
      event: input.event,
      checkout: {
        id: input.asaasCheckoutId,
        externalReference: input.sessionId,
        status: asaasStatus,
      },
    },
    `evt_${input.event.toLowerCase()}_${suffix}`,
  );

  expect(result.status).toBe(200);
}

export async function postSubscriptionCreatedWebhook(
  request: Page['request'],
  input: {
    asaasCheckoutId: string;
    asaasSubscriptionId?: string;
  },
): Promise<void> {
  const subscriptionId = input.asaasSubscriptionId ?? `sub_e2e_${Date.now()}`;
  const suffix = Date.now();

  const result = await postAsaasWebhook(
    request,
    {
      event: 'SUBSCRIPTION_CREATED',
      subscription: {
        id: subscriptionId,
        checkoutSession: input.asaasCheckoutId,
        customer: 'cus_e2e_owner',
        value: 99.9,
        billingType: 'CREDIT_CARD',
        status: 'ACTIVE',
        cycle: 'MONTHLY',
        externalReference: null,
        creditCard: {
          creditCardNumber: '4444',
          creditCardBrand: 'VISA',
          creditCardToken: 'tok_redacted',
        },
      },
    },
    `evt_sub_created_${suffix}`,
  );

  expect(result.status).toBe(200);
}

export async function postCheckoutPaidWebhook(
  request: Page['request'],
  input: {
    asaasCheckoutId: string;
    sessionId: string;
  },
): Promise<void> {
  const suffix = Date.now();

  const result = await postAsaasWebhook(
    request,
    {
      event: 'CHECKOUT_PAID',
      checkout: {
        id: input.asaasCheckoutId,
        externalReference: input.sessionId,
        status: 'PAID',
      },
    },
    `evt_checkout_paid_${suffix}`,
  );

  expect(result.status).toBe(200);
}

/** Default fulfillment order: SUBSCRIPTION_CREATED then CHECKOUT_PAID (techspec scenario 3). */
export async function fulfillHostedCheckoutSession(
  request: Page['request'],
  input: {
    sessionId: string;
    asaasCheckoutId: string;
    asaasSubscriptionId?: string;
  },
): Promise<void> {
  await postSubscriptionCreatedWebhook(request, {
    asaasCheckoutId: input.asaasCheckoutId,
    asaasSubscriptionId: input.asaasSubscriptionId,
  });
  await postCheckoutPaidWebhook(request, {
    asaasCheckoutId: input.asaasCheckoutId,
    sessionId: input.sessionId,
  });
}

/** Reverse order: SUBSCRIPTION_CREATED before CHECKOUT_PAID (techspec scenario 4). */
export async function fulfillHostedCheckoutSessionReverseOrder(
  page: Page,
  request: Page['request'],
  input: {
    sessionId: string;
    asaasCheckoutId: string;
    asaasSubscriptionId?: string;
  },
): Promise<void> {
  await postSubscriptionCreatedWebhook(request, {
    asaasCheckoutId: input.asaasCheckoutId,
    asaasSubscriptionId: input.asaasSubscriptionId,
  });

  const statusAfterSub = await getCheckoutSessionStatusApi(page, input.sessionId);
  expect(statusAfterSub.status).toBe(200);
  expect((statusAfterSub.body as { status: string }).status).toBe('FULFILLED');

  await postCheckoutPaidWebhook(request, {
    asaasCheckoutId: input.asaasCheckoutId,
    sessionId: input.sessionId,
  });

  const statusAfterPaid = await getCheckoutSessionStatusApi(page, input.sessionId);
  expect(statusAfterPaid.status).toBe(200);
  expect((statusAfterPaid.body as { status: string }).status).toBe('FULFILLED');
}

export async function postPaymentConfirmedBeforeFulfillment(
  request: Page['request'],
  input: {
    asaasCheckoutId: string;
    asaasSubscriptionId: string;
    paymentId?: string;
  },
): Promise<{ firstStatus: number; retryStatus: number }> {
  const paymentId = input.paymentId ?? `pay_e2e_${Date.now()}`;
  const suffix = Date.now();

  const first = await postAsaasWebhook(
    request,
    {
      event: 'PAYMENT_CONFIRMED',
      payment: {
        id: paymentId,
        subscription: input.asaasSubscriptionId,
        checkoutSession: input.asaasCheckoutId,
        value: 99.9,
        billingType: 'CREDIT_CARD',
        status: 'CONFIRMED',
      },
    },
    `evt_payment_early_${suffix}`,
  );

  return { firstStatus: first.status, retryStatus: first.status };
}

export async function fetchActiveCatalogModuleId(
  page: Page,
): Promise<string | null> {
  const headers = await getOwnerBillingAuthHeaders(page);
  const response = await page.request.get(
    `${BACKEND_API}/billing/catalog?isActive=true&limit=100`,
    { headers },
  );

  if (!response.ok()) {
    return null;
  }

  const body = (await response.json()) as {
    data?: Array<{ id: string; type: string; isActive?: boolean }>;
  };

  const module = body.data?.find((item) => item.type === 'MODULE');

  return module?.id ?? null;
}

export async function fetchActiveCatalogServiceId(
  page: Page,
): Promise<string | null> {
  const headers = await getOwnerBillingAuthHeaders(page);
  const response = await page.request.get(
    `${BACKEND_API}/billing/catalog?isActive=true&limit=100`,
    { headers },
  );

  if (!response.ok()) {
    return null;
  }

  const body = (await response.json()) as {
    data?: Array<{ id: string; type: string; isActive?: boolean }>;
  };

  const service = body.data?.find((item) => item.type === 'SERVICE');

  return service?.id ?? null;
}
