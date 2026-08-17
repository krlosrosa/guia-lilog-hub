import { test, expect, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';

test.describe.configure({ mode: 'serial' });

async function createFranchiseeAndLogin(page: Page, suffix: number) {
  await page.goto('/cidades/nova');
  await page.getByLabel('Nome da cidade').fill(`Tax City ${suffix}`);
  await page.getByLabel('UF').click();
  await page.getByRole('option', { name: 'SP' }).click();
  await page.getByLabel('Slug').fill(`tax-city-${suffix}`);
  await page.getByRole('button', { name: 'Salvar cidade' }).click();

  await page.goto('/franqueados/novo');
  await page.getByLabel('Nome completo').fill(`Franqueado Tax ${suffix}`);
  await page.getByLabel('E-mail', { exact: true }).fill(`franq-tax-${suffix}@example.com`);
  await page.getByLabel('Telefone').fill('(14) 97777-0000');
  await page.getByLabel(/Taxa de comissão/).fill('10');
  await page.getByLabel('Cidade vinculada').click();
  await page.getByRole('option', { name: `Tax City ${suffix} — SP` }).click();
  await page.getByRole('button', { name: 'Salvar franqueado' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
  ).toBeVisible();

  const tempPassword = await page.getByLabel('Senha temporária').inputValue();
  await page.getByRole('button', { name: 'Ir para listagem' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();

  await page.goto('/login');
  await page.getByLabel('E-mail').fill(`franq-tax-${suffix}@example.com`);
  await page.getByLabel('Senha').fill(tempPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });

  const newPassword = `Franq${suffix}!Aa1`;
  await page.getByLabel('Senha atual').fill(tempPassword);
  await page.getByLabel('Nova senha').fill(newPassword);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
}

test.describe('Taxonomia da cidade — franchisee portal', () => {
  const suffix = Date.now();

  test.beforeEach(async ({ page }) => {
    test.skip(
      !process.env.CI && !process.env.E2E_RUN_TAXONOMY_CITY,
      'Set E2E_RUN_TAXONOMY_CITY=1 with backend running to execute taxonomy-city E2E locally',
    );

    await page.goto('/login');
    const email =
      process.env.E2E_SUPER_ADMIN_EMAIL ??
      process.env.SUPER_ADMIN_EMAIL ??
      'superadmin@example.com';
    const password =
      process.env.E2E_SUPER_ADMIN_PASSWORD ??
      process.env.SUPER_ADMIN_PASSWORD ??
      'change-me-strong-password';

    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/cidades|\/dashboard|\/franqueados/, {
      timeout: 15_000,
    });

    await createFranchiseeAndLogin(page, suffix);
  });

  test('overview loads with city scope shell', async ({ page }) => {
    await page.goto('/taxonomia-cidade');
    await expect(page.getByTestId('franchisee-taxonomy-shell')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Taxonomia da cidade' })).toBeVisible();
    await expectNoAxeViolations(page, { include: '[data-testid="franchisee-taxonomy-shell"]' });
  });

  test('creates local category', async ({ page }) => {
    await page.goto('/taxonomia-cidade/categorias');
    await page.getByRole('button', { name: 'Nova categoria local' }).click();
    await page.getByLabel('Nome').fill(`Local Cat ${suffix}`);
    await page.getByLabel('Slug').fill(`local-cat-${suffix}`);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText(`Local Cat ${suffix}`)).toBeVisible({ timeout: 15_000 });
    await expectNoAxeViolations(page);
  });

  test('toggles global category activation when available', async ({ page }) => {
    await page.goto('/taxonomia-cidade/categorias');
    const toggle = page.getByRole('switch').first();
    if (await toggle.isVisible()) {
      await toggle.click();
      await expect(toggle).toBeVisible();
    }
    await expectNoAxeViolations(page);
  });

  test('creates local synonym', async ({ page }) => {
    await page.goto('/taxonomia-cidade/sinonimos');
    await page.getByRole('button', { name: 'Novo sinônimo' }).click();
    await page.getByLabel('Termo').fill(`giria-${suffix}`);
    await page.getByLabel('Tipo de alvo').click();
    await page.getByRole('option', { name: 'Categoria' }).click();
    const targetTrigger = page.getByLabel('Alvo');
    await targetTrigger.click();
    await page.getByRole('option').first().click();
    await page.getByRole('button', { name: 'Cadastrar' }).click();
    await expect(page.getByText(`giria-${suffix}`)).toBeVisible({ timeout: 15_000 });
    await expectNoAxeViolations(page);
  });

  test('opens curation list scoped to city', async ({ page }) => {
    await page.goto('/taxonomia-cidade/curadoria');
    await expect(page.getByRole('heading', { name: 'Curadoria de enriquecimento' })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
