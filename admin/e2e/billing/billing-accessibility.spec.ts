import { test, expect } from '@playwright/test';

import { expectNoAxeViolations } from '../axe-helpers';
import { loginSuperAdmin } from '../establishment-owner-helpers';
import {
  createOwnerCheckoutSession,
  createOwnerEstablishment,
  isBillingStackReady,
  postCheckoutPaidWebhook,
  setCityMonthlyPrice,
  WEBHOOK_TOKEN,
} from './billing-helpers';

test.describe.configure({ mode: 'serial' });

test.describe('Billing UI accessibility — 7 handoff screens', () => {
  let stackReady = false;
  const suffix = Date.now();
  const cityName = `Billing A11y ${suffix}`;
  const citySlug = `billing-a11y-${suffix}`;
  const establishmentName = `Estabelecimento A11y ${suffix}`;

  test.beforeAll(async () => {
    stackReady = await isBillingStackReady();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!stackReady, 'Requires admin + backend health (see e2e/billing/README.md)');
    await loginSuperAdmin(page);
  });

  test('axe — owner subscriptions overview (trial)', async ({ page, browser }) => {
    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName,
      citySlug,
      establishmentName,
    });

    await ownerPage.goto('/assinaturas');
    await expect(ownerPage.getByTestId('owner-subscriptions-view')).toBeVisible();
    await expect(ownerPage.getByTestId('subscription-card-trial')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="owner-subscriptions-view"]',
    });

    await ownerPage.close();
    await browser.contexts().at(-1)?.close();
  });

  test('axe — owner checkout return (processing state with aria-live)', async ({
    page,
    request,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    await setCityMonthlyPrice(page, cityName, '79.90');

    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Return A11y`,
      citySlug: `${citySlug}-return-a11y`,
      establishmentName: `${establishmentName} Return A11y`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await ownerPage.goto(
      `/assinaturas/checkout/sucesso?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-processing')).toBeVisible();
    await expect(ownerPage.locator('[aria-live="polite"]')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="checkout-return-view"]',
    });

    await postCheckoutPaidWebhook(request, {
      asaasCheckoutId: session.asaasCheckoutId,
      sessionId: session.sessionId,
    });

    await ownerPage.close();
  });

  test('axe — owner checkout return (canceled and expired)', async ({ page }) => {
    const { ownerPage, establishmentId } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Return Terminal`,
      citySlug: `${citySlug}-return-terminal`,
      establishmentName: `${establishmentName} Return Terminal`,
    });

    const session = await createOwnerCheckoutSession(ownerPage, establishmentId);

    await ownerPage.goto(
      `/assinaturas/checkout/cancelado?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-canceled')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="checkout-return-view"]',
    });

    await ownerPage.goto(
      `/assinaturas/checkout/expirado?session=${session.sessionId}`,
    );
    await expect(ownerPage.getByTestId('checkout-return-expired')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="checkout-return-view"]',
    });

    await ownerPage.close();
  });

  test('axe — owner checkout', async ({ page, browser }) => {
    await setCityMonthlyPrice(page, cityName, '79.90');

    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Checkout`,
      citySlug: `${citySlug}-checkout`,
      establishmentName: `${establishmentName} Checkout`,
    });

    await ownerPage.goto('/assinaturas');
    await ownerPage.getByRole('link', { name: /Assinar Mensalidade/i }).click();
    await expect(ownerPage.getByTestId('owner-checkout-view')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="owner-checkout-view"]',
    });

    await ownerPage.close();
    await browser.contexts().at(-1)?.close();
  });

  test('axe — owner addons catalog', async ({ page, browser }) => {
    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Catalog`,
      citySlug: `${citySlug}-catalog`,
      establishmentName: `${establishmentName} Catalog`,
    });

    await ownerPage.goto('/assinaturas/catalogo');
    await expect(ownerPage.getByTestId('addons-catalog-view')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="addons-catalog-view"]',
    });

    await ownerPage.close();
  });

  test('axe — owner invoices history', async ({ page }) => {
    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName: `${cityName} Invoices`,
      citySlug: `${citySlug}-invoices`,
      establishmentName: `${establishmentName} Invoices`,
    });

    await ownerPage.goto('/faturas');
    await expect(ownerPage.getByTestId('invoices-history-view')).toBeVisible();
    await expectNoAxeViolations(ownerPage, {
      include: '[data-testid="invoices-history-view"]',
    });

    await ownerPage.close();
  });

  test('axe — super admin pricing & catalog', async ({ page }) => {
    await page.goto('/precificacao-catalogo');
    await expect(page.getByTestId('admin-pricing-catalog-view')).toBeVisible();
    await expectNoAxeViolations(page, {
      include: '[data-testid="admin-pricing-catalog-view"]',
    });
  });

  test('axe — franchisee commissions and clients', async ({ page }) => {
    const franchiseeSuffix = `${suffix}-fr`;
    const franchiseCity = `Franquia A11y ${franchiseeSuffix}`;
    const franchiseSlug = `franquia-a11y-${franchiseeSuffix}`;
    const franchiseeName = `Franqueado A11y ${franchiseeSuffix}`;
    const franchiseeEmail = `franq-a11y-${franchiseeSuffix}@example.com`;

    await page.goto('/cidades/nova');
    await page.getByLabel('Nome da cidade').fill(franchiseCity);
    await page.getByLabel('UF').click();
    await page.getByRole('option', { name: 'SP' }).click();
    await page.getByLabel('Slug').fill(franchiseSlug);
    await page.getByRole('button', { name: 'Salvar cidade' }).click();

    await page.goto('/franqueados/novo');
    await page.getByLabel('Nome completo').fill(franchiseeName);
    await page.getByLabel('E-mail', { exact: true }).fill(franchiseeEmail);
    await page.getByLabel('Telefone').fill('(14) 98888-0000');
    await page.getByLabel(/Taxa de comissão/).fill('10');
    await page.getByLabel('Cidade vinculada').click();
    await page.getByRole('option', { name: `${franchiseCity} — SP` }).click();
    await page.getByRole('button', { name: 'Salvar franqueado' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
    ).toBeVisible();
    const tempPassword = await page.getByLabel('Senha temporária').inputValue();
    await page.getByRole('button', { name: 'Ir para listagem' }).click();

    await page.getByRole('button', { name: 'Sair' }).click();
    await page.goto('/login');
    await page.getByLabel('E-mail').fill(franchiseeEmail);
    await page.getByLabel('Senha').fill(tempPassword);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });

    const newPassword = `Franq${franchiseeSuffix}!Aa1`;
    await page.getByLabel('Senha atual').fill(tempPassword);
    await page.getByLabel('Nova senha').fill(newPassword);
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

    await page.goto('/comissoes');
    await expect(page.getByTestId('franchisee-commissions-view')).toBeVisible();
    await expectNoAxeViolations(page, {
      include: '[data-testid="franchisee-commissions-view"]',
    });

    await page.goto('/clientes');
    await expect(page.getByTestId('franchisee-clients-view')).toBeVisible();
    await expectNoAxeViolations(page, {
      include: '[data-testid="franchisee-clients-view"]',
    });
  });
});

test.describe('Subscription state visual regression', () => {
  let stackReady = false;

  test.beforeAll(async () => {
    stackReady = await isBillingStackReady();
  });

  test('trial card snapshot at mobile and desktop breakpoints', async ({
    page,
  }) => {
    test.skip(!stackReady, 'Requires admin + backend health');

    const suffix = Date.now();
    await loginSuperAdmin(page);
    const { ownerPage } = await createOwnerEstablishment(page, {
      cityName: `Billing Visual ${suffix}`,
      citySlug: `billing-visual-${suffix}`,
      establishmentName: `Visual ${suffix}`,
    });

    await ownerPage.goto('/assinaturas');
    const trialCard = ownerPage.getByTestId('subscription-card-trial');
    await expect(trialCard).toBeVisible();

    await ownerPage.setViewportSize({ width: 375, height: 812 });
    await expect(trialCard).toHaveScreenshot('subscription-trial-mobile.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.05,
    });

    await ownerPage.setViewportSize({ width: 1280, height: 800 });
    await expect(trialCard).toHaveScreenshot('subscription-trial-desktop.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.05,
    });

    await ownerPage.close();
  });
});
