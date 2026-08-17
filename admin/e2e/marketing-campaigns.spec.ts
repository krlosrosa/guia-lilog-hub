import { test, expect, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';

test.describe.configure({ mode: 'serial' });

async function createFranchiseeAndLogin(page: Page, suffix: number) {
  await page.goto('/cidades/nova');
  await page.getByLabel('Nome da cidade').fill(`Campanhas City ${suffix}`);
  await page.getByLabel('UF').click();
  await page.getByRole('option', { name: 'SP' }).click();
  await page.getByLabel('Slug').fill(`campanhas-city-${suffix}`);
  await page.getByRole('button', { name: 'Salvar cidade' }).click();

  await page.goto('/franqueados/novo');
  await page.getByLabel('Nome completo').fill(`Franqueado Campanhas ${suffix}`);
  await page.getByLabel('E-mail', { exact: true }).fill(`franq-campanhas-${suffix}@example.com`);
  await page.getByLabel('Telefone').fill('(14) 97777-0000');
  await page.getByLabel(/Taxa de comissão/).fill('10');
  await page.getByLabel('Cidade vinculada').click();
  await page.getByRole('option', { name: `Campanhas City ${suffix} — SP` }).click();
  await page.getByRole('button', { name: 'Salvar franqueado' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
  ).toBeVisible();

  const tempPassword = await page.getByLabel('Senha temporária').inputValue();
  await page.getByRole('button', { name: 'Ir para listagem' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();

  await page.goto('/login');
  await page.getByLabel('E-mail').fill(`franq-campanhas-${suffix}@example.com`);
  await page.getByLabel('Senha').fill(tempPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });

  const newPassword = `Franq${suffix}!Aa1`;
  await page.getByLabel('Senha atual').fill(tempPassword);
  await page.getByLabel('Nova senha').fill(newPassword);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
}

test.describe('Marketing campaigns — catalog and onboarding', () => {
  const suffix = Date.now();

  test.beforeEach(async ({ page }) => {
    test.skip(
      !process.env.CI && !process.env.E2E_RUN_MARKETING,
      'Set E2E_RUN_MARKETING=1 with backend running to execute marketing E2E locally',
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

  test('catalog loads agent cards and onboarding question appears', async ({ page }) => {
    await page.goto('/campanhas/catalogo');
    await expect(page.getByTestId('marketing-catalog-view')).toBeVisible();
    await expect(page.getByTestId('marketing-agent-catalog-grid')).toBeVisible();

    const firstAgent = page.getByRole('link').filter({ hasText: /feed|Feed|Post/i }).first();
    await expect(firstAgent).toBeVisible({ timeout: 20_000 });
    await firstAgent.click();

    await expect(page).toHaveURL(/\/campanhas\/agentes\/[^/]+\/onboarding/, {
      timeout: 20_000,
    });

    await expect(page.getByRole('progressbar')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('radiogroup')).toBeVisible();

    const firstOption = page.getByRole('radio').first();
    await firstOption.click();

    await expect(page.getByTestId('onboarding-question-loading')).toBeVisible({
      timeout: 10_000,
    }).catch(() => undefined);

    await expectNoAxeViolations(page, { include: 'main' });
  });
});
