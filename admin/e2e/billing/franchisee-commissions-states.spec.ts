import { test, expect, type Page } from '@playwright/test';

import { loginSuperAdmin } from '../establishment-owner-helpers';
import { isBillingStackReady } from './billing-helpers';

test.describe.configure({ mode: 'serial' });

async function createFranchiseeAndLogin(
  page: Page,
  input: {
    cityName: string;
    citySlug: string;
    franchiseeName: string;
    franchiseeEmail: string;
  },
): Promise<string> {
  await page.goto('/cidades/nova');
  await page.getByLabel('Nome da cidade').fill(input.cityName);
  await page.getByLabel('UF').click();
  await page.getByRole('option', { name: 'SP' }).click();
  await page.getByLabel('Slug').fill(input.citySlug);
  await page.getByRole('button', { name: 'Salvar cidade' }).click();

  await page.goto('/franqueados/novo');
  await page.getByLabel('Nome completo').fill(input.franchiseeName);
  await page.getByLabel('E-mail', { exact: true }).fill(input.franchiseeEmail);
  await page.getByLabel('Telefone').fill('(14) 98888-0000');
  await page.getByLabel(/Taxa de comissão/).fill('10');
  await page.getByLabel('Cidade vinculada').click();
  await page.getByRole('option', { name: `${input.cityName} — SP` }).click();
  await page.getByRole('button', { name: 'Salvar franqueado' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
  ).toBeVisible();
  const tempPassword = await page.getByLabel('Senha temporária').inputValue();
  await page.getByRole('button', { name: 'Ir para listagem' }).click();

  await page.getByRole('button', { name: 'Sair' }).click();
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(input.franchiseeEmail);
  await page.getByLabel('Senha').fill(tempPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });

  const newPassword = `Franq${Date.now()}!Aa1`;
  await page.getByLabel('Senha atual').fill(tempPassword);
  await page.getByLabel('Nova senha').fill(newPassword);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

  return newPassword;
}

function isServerActionRequest(url: string, method: string, headers: Record<string, string>) {
  return method === 'POST' && url.includes('/comissoes') && Boolean(headers['next-action']);
}

test.describe('Franchisee commissions UI states (RF5.1)', () => {
  let stackReady = false;
  const suffix = Date.now();

  test.beforeAll(async () => {
    stackReady = await isBillingStackReady();
  });

  test.beforeEach(async () => {
    test.skip(!stackReady, 'Requires admin + backend health (see e2e/billing/README.md)');
  });

  test('empty — no commissions in period for new franchisee', async ({ page }) => {
    await loginSuperAdmin(page);

    const cityName = `Comissões Vazio ${suffix}`;
    const citySlug = `comissoes-vazio-${suffix}`;
    const franchiseeName = `Franqueado Vazio ${suffix}`;
    const franchiseeEmail = `franq-vazio-${suffix}@example.com`;

    await createFranchiseeAndLogin(page, {
      cityName,
      citySlug,
      franchiseeName,
      franchiseeEmail,
    });

    await page.goto('/comissoes');
    await expect(page.getByTestId('franchisee-commissions-view')).toBeVisible();
    await expect(page.getByTestId('commissions-empty-state')).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByText(/Nenhuma comissão recebida no período/i),
    ).toBeVisible();
  });

  test('loading — spinner while server actions resolve', async ({ page }) => {
    await loginSuperAdmin(page);

    const cityName = `Comissões Loading ${suffix}`;
    const citySlug = `comissoes-loading-${suffix}`;
    const franchiseeName = `Franqueado Loading ${suffix}`;
    const franchiseeEmail = `franq-loading-${suffix}@example.com`;

    await createFranchiseeAndLogin(page, {
      cityName,
      citySlug,
      franchiseeName,
      franchiseeEmail,
    });

    await page.route('**/comissoes', async (route) => {
      const request = route.request();
      const headers = request.headers();

      if (isServerActionRequest(request.url(), request.method(), headers)) {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }

      await route.continue();
    });

    await page.goto('/comissoes');
    await expect(page.getByTestId('commissions-loading')).toBeVisible();
    await expect(page.getByTestId('commissions-loading')).toBeHidden({
      timeout: 30_000,
    });
  });

  test('error — backend failure shows friendly message without definitive totals', async ({
    page,
  }) => {
    await loginSuperAdmin(page);

    const cityName = `Comissões Erro ${suffix}`;
    const citySlug = `comissoes-erro-${suffix}`;
    const franchiseeName = `Franqueado Erro ${suffix}`;
    const franchiseeEmail = `franq-erro-${suffix}@example.com`;

    await createFranchiseeAndLogin(page, {
      cityName,
      citySlug,
      franchiseeName,
      franchiseeEmail,
    });

    await page.route('**/comissoes', async (route) => {
      const request = route.request();
      const headers = request.headers();

      if (isServerActionRequest(request.url(), request.method(), headers)) {
        await route.fulfill({
          status: 500,
          contentType: 'text/plain',
          body: 'Internal Server Error',
        });
        return;
      }

      await route.continue();
    });

    await page.goto('/comissoes');
    await expect(page.getByTestId('commissions-load-error')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('alert')).toContainText(/Não foi possível carregar/i);
    await expect(page.getByText('—').first()).toBeVisible();
    await expect(page.getByText(/Extrato indisponível/i)).toBeVisible();
  });
});
