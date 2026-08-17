import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { test, expect, type Page } from '@playwright/test';

import { expectNoAxeViolations, getSuperAdminCredentials } from './axe-helpers';

test.describe.configure({ mode: 'serial' });

const adminRoot = path.dirname(fileURLToPath(import.meta.url));
const superAdminAuthPath = path.join(adminRoot, '.auth/super-admin.json');

async function createCity(
  page: Page,
  name: string,
  slug: string,
  uf = 'SP',
) {
  await page.goto('/cidades/nova');
  await page.getByLabel('Nome da cidade').fill(name);
  await page.getByLabel('UF').click();
  await page.getByRole('option', { name: uf }).click();
  await page.getByLabel('Slug').fill(slug);
  await page.getByRole('button', { name: 'Salvar cidade' }).click();
  await expect(page).toHaveURL(/\/cidades$/);
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function openFranchiseeEdit(page: Page, franchiseeName: string) {
  await page.goto('/franqueados');
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: franchiseeName, exact: true }),
  });
  await row.getByRole('link', { name: 'Editar' }).click();
  await expect(page).toHaveURL(/\/franqueados\/[^/]+\/editar$/);
}

test.describe('Super Admin franchisees create', () => {
  test.describe.serial('F1–F8 — franchisee lifecycle', () => {
    const suffix = Date.now();
    const cityName = `Cidade Franqueado ${suffix}`;
    const citySlug = `cidade-franqueado-${suffix}`;
    const franchiseeAName = `Franqueado A ${suffix}`;
    const franchiseeAEmail = `franqueado-a-${suffix}@example.com`;
    const franchiseeBName = `Franqueado B ${suffix}`;
    const franchiseeBEmail = `franqueado-b-${suffix}@example.com`;
    const franchiseeF6Name = `Franqueado F6 ${suffix}`;
    const franchiseeF6Email = `franqueado-f6-${suffix}@example.com`;

    let franchiseeATempPassword = '';
    let franchiseeF6TempPassword = '';
    let franchiseeF6CityLabel = '';

    test('F1 — creates franchisee and shows temporary password modal', async ({
      page,
    }) => {
      await createCity(page, cityName, citySlug);

      await page.goto('/franqueados/novo');
      await page.getByLabel('Nome completo').fill(franchiseeAName);
      await page.getByLabel('E-mail', { exact: true }).fill(franchiseeAEmail);
      await page.getByLabel('Telefone').fill('(11) 98765-4321');
      await page.getByLabel(/Taxa de comissão/).fill('8.5');
      await page.getByLabel('Cidade vinculada').click();
      await page.getByRole('option', { name: `${cityName} — SP` }).click();
      await page.getByRole('button', { name: 'Salvar franqueado' }).click();

      await expect(
        page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
      ).toBeVisible();
      franchiseeATempPassword = await page.getByLabel('Senha temporária').inputValue();
      expect(franchiseeATempPassword.length).toBeGreaterThan(0);
      await page.getByRole('button', { name: 'Copiar senha temporária' }).click();
      await expect(page.getByText('Copiado!')).toBeVisible();
      await page.getByRole('button', { name: 'Ir para listagem' }).click();
      await expect(page).toHaveURL(/\/franqueados$/);
      await expect(
        page.getByRole('cell', { name: franchiseeAName, exact: true }),
      ).toBeVisible();
    });

    test('F2 — duplicate email shows inline alert', async ({ page }) => {
      const cityNameF2 = `Cidade F2 ${suffix}`;
      const citySlugF2 = `cidade-f2-${suffix}`;
      await createCity(page, cityNameF2, citySlugF2, 'RJ');

      await page.goto('/franqueados/novo');
      await page.getByLabel('Nome completo').fill('Outro Nome');
      await page.getByLabel('E-mail', { exact: true }).fill(franchiseeAEmail);
      await page.getByLabel('Telefone').fill('(11) 91234-5678');
      await page.getByLabel(/Taxa de comissão/).fill('10');
      await page.getByLabel('Cidade vinculada').click();
      await page.getByRole('option', { name: `${cityNameF2} — RJ` }).click();
      await page.getByRole('button', { name: 'Salvar franqueado' }).click();
      await expect(page.locator('#franchisee-email-duplicate-error')).toContainText(
        'e-mail',
      );
    });

    test('F3 — occupied city shows alert citing occupant', async ({
      page,
      context,
    }) => {
      const cityNameF3 = `Cidade F3 ${suffix}`;
      const citySlugF3 = `cidade-f3-${suffix}`;
      await createCity(page, cityNameF3, citySlugF3, 'MG');
      const cityLabel = `${cityNameF3} — MG`;

      await page.goto('/franqueados/novo');
      await page.getByLabel('Nome completo').fill(franchiseeBName);
      await page.getByLabel('E-mail', { exact: true }).fill(franchiseeBEmail);
      await page.getByLabel('Telefone').fill('(21) 99876-5432');
      await page.getByLabel(/Taxa de comissão/).fill('9');
      await page.getByLabel('Cidade vinculada').click();
      await page.getByRole('option', { name: cityLabel }).click();

      const occupantPage = await context.newPage();
      await occupantPage.goto('/franqueados/novo');
      await occupantPage.getByLabel('Nome completo').fill(`Ocupante ${suffix}`);
      await occupantPage
        .getByLabel('E-mail', { exact: true })
        .fill(`ocupante-${suffix}@example.com`);
      await occupantPage.getByLabel('Telefone').fill('(31) 98765-4321');
      await occupantPage.getByLabel(/Taxa de comissão/).fill('7');
      await occupantPage.getByLabel('Cidade vinculada').click();
      await occupantPage.getByRole('option', { name: cityLabel }).click();
      await occupantPage
        .getByRole('button', { name: 'Salvar franqueado' })
        .click();
      await expect(
        occupantPage.getByRole('dialog', { name: 'Franqueado cadastrado' }),
      ).toBeVisible();
      await occupantPage.close();

      await page.getByRole('button', { name: 'Salvar franqueado' }).click();
      await expect(page.locator('#franchisee-city-occupied-error')).toContainText(
        `Ocupante ${suffix}`,
      );
    });

    test('F4 — edit city links: add, swap, remove, last-city block', async ({
      page,
    }) => {
      const cityLinkName = `Cidade Link F4 ${suffix}`;
      const cityLinkSlug = `cidade-link-f4-${suffix}`;
      const citySwapName = `Cidade Swap F4 ${suffix}`;
      const citySwapSlug = `cidade-swap-f4-${suffix}`;

      await createCity(page, cityLinkName, cityLinkSlug, 'PR');
      await createCity(page, citySwapName, citySwapSlug, 'SC');

      await openFranchiseeEdit(page, franchiseeAName);
      await expect(page.getByText(cityName)).toBeVisible();

      await page.getByRole('button', { name: 'Vincular cidade' }).click();
      await page.getByLabel('Cidade').click();
      await page.getByRole('option', { name: `${cityLinkName} — PR` }).click();
      await page.getByRole('button', { name: 'Vincular' }).click();
      await expect(page.getByText(cityLinkName)).toBeVisible();

      const sourceRow = page.getByRole('listitem').filter({
        hasText: cityName,
      });
      await sourceRow.getByRole('button', { name: 'Trocar' }).click();
      await page.getByLabel('Nova cidade').click();
      await page.getByRole('option', { name: `${citySwapName} — SC` }).click();
      await page.getByRole('button', { name: 'Confirmar troca' }).click();
      await expect(page.getByText(citySwapName)).toBeVisible();
      await expect(page.getByText(cityName)).not.toBeVisible();

      const swapRow = page.getByRole('listitem').filter({
        hasText: citySwapName,
      });
      await swapRow.getByRole('button', { name: 'Remover' }).click();
      await expect(page.getByText(citySwapName)).not.toBeVisible();

      const lastCityRow = page.getByRole('listitem').filter({
        hasText: cityLinkName,
      });
      const removeButton = lastCityRow.getByRole('button', { name: 'Remover' });
      await expect(removeButton).toBeDisabled();
      await expect(removeButton).toHaveAttribute('aria-disabled', 'true');
    });

    test('F5 — deactivated franchisee login fails with generic error', async ({
      page,
    }) => {
      await openFranchiseeEdit(page, franchiseeAName);
      await page.getByRole('button', { name: 'Desativar franqueado' }).click();
      await expect(page.getByText('Inativo')).toBeVisible();

      await logout(page);
      await login(page, franchiseeAEmail, franchiseeATempPassword);
      await expect(page.locator('#login-error')).toContainText(
        'E-mail ou senha inválidos',
      );
      await expect(page.locator('#login-error')).not.toContainText(
        franchiseeAEmail,
      );

      const { email, newPassword } = getSuperAdminCredentials();
      await login(page, email, newPassword);
      await expect(page).toHaveURL(/\/cidades$/, { timeout: 15_000 });
    });

    test('F6 — franchisee login, change password, dashboard with cities', async ({
      page,
    }) => {
      const cityNameF6 = `Cidade F6 ${suffix}`;
      const citySlugF6 = `cidade-f6-${suffix}`;
      franchiseeF6CityLabel = `${cityNameF6} — RS`;
      await createCity(page, cityNameF6, citySlugF6, 'RS');

      await page.goto('/franqueados/novo');
      await page.getByLabel('Nome completo').fill(franchiseeF6Name);
      await page.getByLabel('E-mail', { exact: true }).fill(franchiseeF6Email);
      await page.getByLabel('Telefone').fill('(51) 98765-4321');
      await page.getByLabel(/Taxa de comissão/).fill('11');
      await page.getByLabel('Cidade vinculada').click();
      await page.getByRole('option', { name: franchiseeF6CityLabel }).click();
      await page.getByRole('button', { name: 'Salvar franqueado' }).click();
      await expect(
        page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
      ).toBeVisible();
      franchiseeF6TempPassword = await page.getByLabel('Senha temporária').inputValue();
      await page.getByRole('button', { name: 'Ir para listagem' }).click();

      await logout(page);
      await login(page, franchiseeF6Email, franchiseeF6TempPassword);
      await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });
      await expectNoAxeViolations(page);

      const newPassword = `Franchisee${suffix}!Aa`;
      await page.getByLabel('Senha atual').fill(franchiseeF6TempPassword);
      await page.getByLabel('Nova senha').fill(newPassword);
      await page.getByRole('button', { name: 'Salvar nova senha' }).click();

      await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
      await expect(
        page.getByRole('heading', { name: new RegExp(`Olá, ${franchiseeF6Name.split(' ')[0]}`) }),
      ).toBeVisible();
      await expect(page.getByText(cityNameF6)).toBeVisible();
      await expect(page.getByText('Em breve')).toBeVisible();
      await expect(page.getByText('Taxa de comissão')).toBeVisible();
      await expect(page.getByText('Cidades vinculadas')).toBeVisible();
    });

    test('F7 — franchisee is forbidden on /franqueados', async ({ page }) => {
      await page.goto('/franqueados');
      await expect(
        page.getByRole('heading', { name: 'Acesso negado' }),
      ).toBeVisible();
    });

    test('F8 — axe-core AA on franchisee and super-admin routes', async ({
      page,
      browser,
    }) => {
      await page.goto('/dashboard');
      await expectNoAxeViolations(page);

      test.skip(
        !existsSync(superAdminAuthPath),
        'Super Admin auth state required for admin axe checks',
      );

      const adminContext = await browser.newContext({
        storageState: superAdminAuthPath,
      });
      const adminPage = await adminContext.newPage();

      await adminPage.goto('/franqueados');
      await expectNoAxeViolations(adminPage);

      await adminPage.goto('/franqueados/novo');
      await expectNoAxeViolations(adminPage);

      await adminContext.close();
    });
  });
});
