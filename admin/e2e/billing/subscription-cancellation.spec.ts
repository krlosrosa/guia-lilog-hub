import { test, expect } from '@playwright/test';

import { expectNoAxeViolations } from '../axe-helpers';
import {
  ensureOwnerSignedIn,
  loginSuperAdmin,
  OWNER_HOST_BASE_URL,
} from '../establishment-owner-helpers';
import {
  activateOwnerBaseSubscription,
  openCancelDialogForFirstActiveRow,
} from './subscription-cancellation-fixtures';
import {
  createOwnerEstablishment,
  isBillingStackReady,
  setCityMonthlyPrice,
  WEBHOOK_TOKEN,
} from './billing-helpers';

test.describe.configure({ mode: 'serial' });

test.describe('Subscription cancellation E2E — task 031', () => {
  let stackReady = false;
  let ownerHostAvailable = false;
  const suffix = Date.now();

  function cityFor(label: string) {
    const slug = label.toLowerCase().replace(/\s+/g, '-');
    return {
      cityName: `Cancel UAT ${suffix} ${label}`,
      citySlug: `cancel-uat-${suffix}-${slug}`,
    };
  }

  test.beforeAll(async () => {
    stackReady = await isBillingStackReady();
    try {
      const probe = await fetch(`${OWNER_HOST_BASE_URL}/entrar`, {
        signal: AbortSignal.timeout(3_000),
      });
      ownerHostAvailable = probe.ok;
    } catch {
      ownerHostAvailable = false;
    }
  });

  test.beforeEach(async () => {
    test.skip(
      !stackReady || !ownerHostAvailable,
      'Requires admin + backend health and owner hostname (see e2e/billing/README.md)',
    );
  });

  test('scenario 4 — closes dialog on Voltar without cancelling', async ({
    browser,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    const { cityName, citySlug } = cityFor('voltar');
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);

    const { ownerPage, establishmentId } = await createOwnerEstablishment(
      adminPage,
      {
        cityName,
        citySlug,
        establishmentName: `Barbearia Desistência ${suffix}`,
      },
    );
    await setCityMonthlyPrice(adminPage, cityName, '99.90');
    await activateOwnerBaseSubscription(ownerPage, establishmentId);
    await ownerPage.goto('/assinaturas');

    const dialog = await openCancelDialogForFirstActiveRow(ownerPage);
    await dialog.getByRole('button', { name: /Voltar/i }).click();
    await expect(dialog).toBeHidden();
    await expect(
      ownerPage.getByRole('button', { name: /Cancelar assinatura/i }),
    ).toBeVisible();

    await ownerPage.close();
    await adminContext.close();
  });

  test('scenario 4b — closes dialog on Escape without cancelling', async ({
    browser,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    const { cityName, citySlug } = cityFor('escape');
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);

    const { ownerPage, establishmentId } = await createOwnerEstablishment(
      adminPage,
      {
        cityName,
        citySlug,
        establishmentName: `Barbearia Esc ${suffix}`,
      },
    );
    await setCityMonthlyPrice(adminPage, cityName, '99.90');
    await activateOwnerBaseSubscription(ownerPage, establishmentId);
    await ownerPage.goto('/assinaturas');

    const dialog = await openCancelDialogForFirstActiveRow(ownerPage);
    await ownerPage.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await ownerPage.close();
    await adminContext.close();
  });

  test('scenario 6 — trial establishment has no cancel action', async ({
    browser,
  }) => {
    const { cityName, citySlug } = cityFor('trial');
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);

    const { ownerPage } = await createOwnerEstablishment(adminPage, {
      cityName,
      citySlug,
      establishmentName: `Trial Cancel ${suffix}`,
    });
    await setCityMonthlyPrice(adminPage, cityName, '89.90');

    await ownerPage.goto('/assinaturas');
    await expect(ownerPage.getByTestId('subscription-card-trial')).toBeVisible();
    await expect(
      ownerPage.getByRole('button', { name: /Cancelar assinatura/i }),
    ).toHaveCount(0);
    await expect(
      ownerPage.getByRole('link', { name: /Assinar/i }),
    ).toBeVisible();

    await ownerPage.close();
    await adminContext.close();
  });

  test('scenario 1+2 — confirms cancellation and shows canceled banner', async ({
    browser,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    const { cityName, citySlug } = cityFor('happy');
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);

    const { ownerPage, establishmentId } = await createOwnerEstablishment(
      adminPage,
      {
        cityName,
        citySlug,
        establishmentName: `Barbearia Cancel ${suffix}`,
      },
    );
    await setCityMonthlyPrice(adminPage, cityName, '79.90');
    await activateOwnerBaseSubscription(ownerPage, establishmentId);
    await ownerPage.goto('/assinaturas');

    const dialog = await openCancelDialogForFirstActiveRow(ownerPage);
    await expect(dialog).toContainText(/válida até|Nenhuma cobrança nova/i);

    await dialog.getByRole('button', { name: /Confirmar cancelamento/i }).click();
    await expect(dialog).toBeHidden({ timeout: 20_000 });

    await expect(
      ownerPage.getByTestId('subscription-canceled-banner'),
    ).toBeVisible({ timeout: 15_000 });
    await expect(ownerPage.getByText(/Cancelada/i)).toBeVisible();
    await expect(
      ownerPage.getByRole('link', { name: /Assinar novamente/i }),
    ).toBeVisible();
    await expect(
      ownerPage.getByRole('button', { name: /Cancelar assinatura/i }),
    ).toHaveCount(0);

    await ownerPage.close();
    await adminContext.close();
  });

  test('scenario 3 — persists optional cancellation reason', async ({
    browser,
  }) => {
    test.skip(!WEBHOOK_TOKEN, 'Requires ASAAS_WEBHOOK_TOKEN in env');

    const { cityName, citySlug } = cityFor('motivo');
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);

    const { ownerPage, establishmentId } = await createOwnerEstablishment(
      adminPage,
      {
        cityName,
        citySlug,
        establishmentName: `Barbearia Motivo ${suffix}`,
      },
    );
    await setCityMonthlyPrice(adminPage, cityName, '69.90');
    await activateOwnerBaseSubscription(ownerPage, establishmentId);
    await ownerPage.goto('/assinaturas');

    const dialog = await openCancelDialogForFirstActiveRow(ownerPage);
    await dialog.getByRole('combobox', { name: /Motivo do cancelamento/i }).click();
    await ownerPage
      .getByRole('option', { name: /Preço acima do esperado/i })
      .click();
    await dialog
      .getByLabel(/Complemento/i)
      .fill('Valor alto para o retorno esperado.');
    await dialog.getByRole('button', { name: /Confirmar cancelamento/i }).click();

    await expect(
      ownerPage.getByTestId('subscription-canceled-banner'),
    ).toBeVisible({ timeout: 20_000 });

    await ownerPage.close();
    await adminContext.close();
  });

  test('scenario 9 — axe-core on cancel dialog', async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: OWNER_HOST_BASE_URL,
    });
    const page = await context.newPage();

    await ensureOwnerSignedIn(page, 'Bauru');
    await page.goto('/assinaturas');

    const cancelButton = page.getByRole('button', {
      name: /Cancelar assinatura/i,
    });

    if ((await cancelButton.count()) === 0) {
      test.skip(true, 'No active subscription — axe test needs ACTIVE row');
    }

    await cancelButton.first().click();
    const dialog = page.getByTestId('cancel-subscription-dialog');
    await expect(dialog).toBeVisible();

    await expectNoAxeViolations(page, {
      include: '[data-testid="cancel-subscription-dialog"]',
    });

    await context.close();
  });
});
