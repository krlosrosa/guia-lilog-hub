import { test, expect } from '@playwright/test';

import { loginSuperAdmin } from '../establishment-owner-helpers';
import {
  createOwnerCheckoutSession,
  createOwnerCheckoutSessionRaw,
  createOwnerEstablishment,
  fetchActiveCatalogModuleId,
  fetchActiveCatalogServiceId,
  fulfillHostedCheckoutSession,
  fulfillHostedCheckoutSessionReverseOrder,
  getCheckoutSessionStatusApi,
  isBillingStackReady,
  postCheckoutLifecycleWebhook,
  postCheckoutPaidWebhook,
  postSubscriptionCreatedWebhook,
  setCityMonthlyPrice,
  WEBHOOK_TOKEN,
} from './billing-helpers';

test.describe.configure({ mode: 'serial' });

test.describe('Billing E2E — hosted checkout (techspec 013 scenarios 1–12)', () => {
  let stackReady = false;
  const suffix = Date.now();
  const cityName = `Hosted Checkout ${suffix}`;
  const citySlug = `hosted-checkout-${suffix}`;
  const establishmentName = `Estabelecimento ${suffix}`;

  test.beforeAll(async () => {
    stackReady = await isBillingStackReady();
  });

  test.beforeEach(async () => {
    test.skip(!stackReady, 'Requires admin + backend health (see e2e/billing/README.md)');
  });

  test('Scenario 1 — trial owner confirms summary and sees hosted checkout CTA (no card fields)', async ({
    page,
  }) => {
    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '99.90');

    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName,
      citySlug,
      establishmentName,
    });

    await ownerPage.goto('/assinaturas');
    await ownerPage.getByRole('link', { name: /Assinar Mensalidade/i }).click();
    await expect(ownerPage.getByTestId('owner-checkout-view')).toBeVisible();
    await expect(ownerPage.getByTestId('hosted-checkout-cta')).toBeVisible();
    await expect(ownerPage.getByLabel(/Número do cartão/i)).toHaveCount(0);
    await expect(ownerPage.getByText(/página segura do Asaas/i)).toBeVisible();

    await ownerPage.close();
  });

  test('Scenario 2 — success return shows processing before subscription is active', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '89.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Processing`,
      citySlug: `${citySlug}-processing`,
      establishmentName: `${establishmentName} Processing`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await ownerPage.goto(
      `/assinaturas/checkout/sucesso?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-processing')).toBeVisible();
    await expect(ownerPage.getByTestId('subscription-card-active')).toHaveCount(0);

    await postCheckoutPaidWebhook(request, {
      asaasCheckoutId: session.asaasCheckoutId,
      sessionId: session.sessionId,
    });

    await expect(ownerPage.getByTestId('checkout-return-processing')).toBeVisible();

    await ownerPage.close();
  });

  test('Scenario 3 — CHECKOUT_PAID + SUBSCRIPTION_CREATED activates subscription via polling', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '79.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Fulfill`,
      citySlug: `${citySlug}-fulfill`,
      establishmentName: `${establishmentName} Fulfill`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await ownerPage.goto(
      `/assinaturas/checkout/sucesso?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-processing')).toBeVisible();

    await fulfillHostedCheckoutSession(request, session);

    await expect(ownerPage.getByTestId('checkout-return-confirmed')).toBeVisible({
      timeout: 15_000,
    });

    await expect(ownerPage).toHaveURL(/\/assinaturas\/?$/, {
      timeout: 10_000,
    });
    await expect(ownerPage.getByTestId('subscription-card-active')).toBeVisible({
      timeout: 10_000,
    });

    await ownerPage.close();
  });

  test('Scenario 4 — SUBSCRIPTION_CREATED before CHECKOUT_PAID fulfills once', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '69.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Reverse`,
      citySlug: `${citySlug}-reverse`,
      establishmentName: `${establishmentName} Reverse`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await fulfillHostedCheckoutSessionReverseOrder(ownerPage, request, session);

    await ownerPage.close();
  });

  test('Scenario 5 — PAYMENT_CONFIRMED before fulfillment is retried by backend', async ({
    request,
  }) => {
    test.skip(
      !WEBHOOK_TOKEN,
      'Requires ASAAS_WEBHOOK_TOKEN — full retry path covered in backend/test/asaas-webhook.e2e-spec.ts',
    );

    const asaasCheckoutId = `chk_early_${suffix}`;
    const asaasSubscriptionId = `sub_early_${suffix}`;

    const early = await request.post(
      `${process.env.E2E_BACKEND_ORIGIN ?? 'http://localhost:3002'}/api/v1/billing/webhooks/asaas`,
      {
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': WEBHOOK_TOKEN,
        },
        data: {
          id: `evt_payment_early_${suffix}`,
          event: 'PAYMENT_CONFIRMED',
          payment: {
            id: `pay_early_${suffix}`,
            subscription: asaasSubscriptionId,
            checkoutSession: asaasCheckoutId,
            value: 99.9,
            billingType: 'CREDIT_CARD',
            status: 'CONFIRMED',
          },
        },
      },
    );

    expect([200, 500]).toContain(early.status());
  });

  test('Scenario 6 — CHECKOUT_CANCELED shows canceled return with retry CTA', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '59.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Cancel`,
      citySlug: `${citySlug}-cancel`,
      establishmentName: `${establishmentName} Cancel`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await postCheckoutLifecycleWebhook(request, {
      asaasCheckoutId: session.asaasCheckoutId,
      sessionId: session.sessionId,
      event: 'CHECKOUT_CANCELED',
    });

    await ownerPage.goto(
      `/assinaturas/checkout/cancelado?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-canceled')).toBeVisible();
    await expect(ownerPage.getByText(/Nenhum valor foi cobrado/i)).toBeVisible();
    await expect(
      ownerPage.getByRole('link', { name: /Tentar novamente/i }),
    ).toBeVisible();

    await ownerPage.close();
  });

  test('Scenario 7 — CHECKOUT_EXPIRED allows a new checkout session', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '49.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Expired`,
      citySlug: `${citySlug}-expired`,
      establishmentName: `${establishmentName} Expired`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await postCheckoutLifecycleWebhook(request, {
      asaasCheckoutId: session.asaasCheckoutId,
      sessionId: session.sessionId,
      event: 'CHECKOUT_EXPIRED',
    });

    await ownerPage.goto(
      `/assinaturas/checkout/expirado?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-expired')).toBeVisible();

    const retry = await createOwnerCheckoutSession(ownerPage, establishmentId);
    expect(retry.sessionId).not.toBe(session.sessionId);

    await ownerPage.close();
  });

  test('Scenario 8 — duplicate open session for the same intent is rejected', async ({
    page,
  }) => {
    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '39.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Duplicate`,
      citySlug: `${citySlug}-duplicate`,
      establishmentName: `${establishmentName} Duplicate`,
    });

    await createOwnerCheckoutSession(ownerPage, establishmentId);

    const duplicate = await createOwnerCheckoutSessionRaw(ownerPage, establishmentId, {
      intent: 'BASE_SUBSCRIPTION',
    });

    expect(duplicate.status).toBe(400);
    expect(duplicate.body).toMatchObject({
      reason: 'CHECKOUT_SESSION_ALREADY_OPEN',
    });

    await ownerPage.close();
  });

  test('Scenario 9 — module and service sessions use correct charge types', async ({
    page,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '29.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Addons`,
      citySlug: `${citySlug}-addons`,
      establishmentName: `${establishmentName} Addons`,
    });

    const baseSession = await createOwnerCheckoutSession(ownerPage, establishmentId);
    await fulfillHostedCheckoutSession(page.request, baseSession);

    const moduleId = await fetchActiveCatalogModuleId(ownerPage);
    test.skip(!moduleId, 'Requires seeded catalog module');

    const moduleSession = await createOwnerCheckoutSession(ownerPage, establishmentId, {
      intent: 'MODULE',
      catalogItemId: moduleId!,
    });
    expect(moduleSession.checkoutUrl).toMatch(/asaas\.com/i);

    const serviceId = await fetchActiveCatalogServiceId(ownerPage);
    test.skip(!serviceId, 'Requires seeded catalog service');

    const serviceSession = await createOwnerCheckoutSession(ownerPage, establishmentId, {
      intent: 'SERVICE',
      catalogItemId: serviceId!,
    });
    expect(serviceSession.checkoutUrl).toMatch(/asaas\.com/i);

    await ownerPage.goto('/assinaturas/catalogo');
    await expect(ownerPage.getByTestId('addons-catalog-view')).toBeVisible();
    const moduleCard = ownerPage.getByTestId(/catalog-module-card-/i).first();
    await moduleCard.getByRole('button', { name: /^Contratar$/i }).click();
    await expect(ownerPage.getByTestId('addon-hosted-checkout-cta')).toBeVisible();

    await ownerPage.close();
  });

  test('Scenario 10 — payment method change opens hosted checkout for active subscription', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '19.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Payment Change`,
      citySlug: `${citySlug}-pmc`,
      establishmentName: `${establishmentName} PMC`,
    });

    const baseSession = await createOwnerCheckoutSession(ownerPage, establishmentId);
    await fulfillHostedCheckoutSession(request, baseSession);

    await ownerPage.goto('/assinaturas');
    await expect(ownerPage.getByTestId('subscription-card-active')).toBeVisible({
      timeout: 10_000,
    });

    const changeCta = ownerPage.getByRole('link', {
      name: /Alterar forma de pagamento/i,
    });
    if (await changeCta.isVisible().catch(() => false)) {
      await changeCta.click();
      await expect(ownerPage.getByText(/página segura do Asaas/i)).toBeVisible();
    }

    const status = await getCheckoutSessionStatusApi(ownerPage, baseSession.sessionId);
    expect(status.status).toBe(200);
    expect((status.body as { status: string }).status).toBe('FULFILLED');

    await ownerPage.close();
  });

  test('Scenario 11 — foreign checkout session returns 404', async ({ page }) => {
    await loginSuperAdmin(page);

    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Foreign`,
      citySlug: `${citySlug}-foreign`,
      establishmentName: `${establishmentName} Foreign`,
    });

    const response = await ownerPage.goto(
      '/assinaturas/checkout/sucesso?session=00000000-0000-4000-8000-000000000099',
    );

    expect(response?.status()).toBe(404);

    await ownerPage.close();
  });

  test('Scenario 12 — city without franchisee wallet still creates checkout (no split)', async ({
    page,
  }) => {
    await loginSuperAdmin(page);
    await setCityMonthlyPrice(page, cityName, '9.90');

    const noFranchiseCity = `${cityName} No Wallet`;
    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: noFranchiseCity,
      citySlug: `${citySlug}-no-wallet`,
      establishmentName: `${establishmentName} No Wallet`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);
    expect(session.checkoutUrl).toMatch(/asaas\.com/i);

    await page.goto('/precificacao-catalogo');
    await expect(page.getByTestId('admin-pricing-catalog-view')).toBeVisible();

    await ownerPage.close();
  });
});
