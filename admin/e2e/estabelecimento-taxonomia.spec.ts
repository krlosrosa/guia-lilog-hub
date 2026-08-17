import { test, expect, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';
import {
  createCityWithHostname,
  ensureOwnerSignedIn,
  ESTABLISHMENT_DETAIL_URL,
  loginSuperAdmin,
} from './establishment-owner-helpers';

test.describe.configure({ mode: 'serial', timeout: 120_000 });

async function createFranchiseeForCity(
  page: Page,
  suffix: number,
  cityName: string,
): Promise<{ email: string; password: string }> {
  await page.goto('/franqueados/novo');
  await page.getByLabel('Nome completo').fill(`Franqueado Tax Owner ${suffix}`);
  await page
    .getByLabel('E-mail', { exact: true })
    .fill(`franq-owner-tax-${suffix}@example.com`);
  await page.getByLabel('Telefone').fill('(14) 97777-0001');
  await page.getByLabel(/Taxa de comissão/).fill('10');
  await page.getByLabel('Cidade vinculada').click();
  await page.getByRole('option', { name: new RegExp(cityName) }).click();
  await page.getByRole('button', { name: 'Salvar franqueado' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
  ).toBeVisible();

  const tempPassword = await page.getByLabel('Senha temporária').inputValue();
  await page.getByRole('button', { name: 'Ir para listagem' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();

  const newPassword = `FranqOwner${suffix}!Aa1`;
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(`franq-owner-tax-${suffix}@example.com`);
  await page.getByLabel('Senha').fill(tempPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });
  await page.getByLabel('Senha atual').fill(tempPassword);
  await page.getByLabel('Nova senha').fill(newPassword);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

  return {
    email: `franq-owner-tax-${suffix}@example.com`,
    password: newPassword,
  };
}

async function seedLocalTaxonomyViaFranchisee(
  page: Page,
  suffix: number,
): Promise<{ rootName: string; subName: string; attributeName: string }> {
  const rootName = `Local Raiz ${suffix}`;
  const subName = `Local Sub ${suffix}`;
  const attributeName = `Local Attr ${suffix}`;

  await page.goto('/taxonomia-cidade/categorias');
  await page.getByRole('button', { name: 'Nova categoria local' }).click();
  await page.getByLabel('Nome').fill(rootName);
  await page.getByLabel('Slug').fill(`local-root-${suffix}`);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(rootName)).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'Nova categoria local' }).click();
  await page.getByLabel('Nome').fill(subName);
  await page.getByLabel('Slug').fill(`local-sub-${suffix}`);
  await page.getByLabel('Categoria-pai').click();
  await page.getByRole('option', { name: rootName }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(subName)).toBeVisible({ timeout: 15_000 });

  await page.goto('/taxonomia-cidade/atributos');
  await page.getByRole('button', { name: 'Novo atributo local' }).click();
  await page.getByLabel('Nome').fill(attributeName);
  await page.getByLabel('Slug').fill(`local-attr-${suffix}`);
  await page.getByRole('checkbox', { name: new RegExp(subName) }).check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(attributeName)).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'Sair' }).click();

  return { rootName, subName, attributeName };
}

async function createEstablishment(
  page: Page,
  name: string,
  cityName: string,
): Promise<string> {
  await ensureOwnerSignedIn(page, cityName);
  await page.goto('/estabelecimentos/novo');
  await page.getByLabel('Nome do estabelecimento').fill(name);
  await page.getByRole('button', { name: 'Criar estabelecimento' }).click();
  await expect(page).toHaveURL(ESTABLISHMENT_DETAIL_URL, { timeout: 15_000 });
  return page.url().split('/').pop() ?? '';
}

async function openProfileTab(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Perfil do Negócio' }).click();
  await expect(page.getByTestId('establishment-taxonomy-selection')).toBeVisible({
    timeout: 15_000,
  });
}

async function selectTaxonomyRoot(page: Page, name: string): Promise<void> {
  await page.getByLabel(/^Categoria/).click();
  await page.getByRole('option', { name }).click();
}

async function selectTaxonomySubcategory(page: Page, name: string): Promise<void> {
  await page.getByLabel(/^Subcategoria/).click();
  await page.getByRole('option', { name }).click();
}

async function fillMinimalAddress(page: Page): Promise<void> {
  await page.getByLabel('CEP').fill('17010-000');
  await page.getByLabel('Rua').fill('Rua Taxonomia E2E');
  await page.getByLabel('Número').fill('50');
  await page.getByLabel('Bairro').fill('Centro');
}

test.describe('Estabelecimento — taxonomia na aba Perfil', () => {
  const suffix = Date.now();
  const cityName = `Tax Owner City ${suffix}`;
  const citySlug = `tax-owner-city-${suffix}`;
  const hostname = `tax-owner-${suffix}.guia.local`;

  let establishmentId = '';
  let localRootName = '';
  let localSubName = '';
  let localAttributeName = '';

  test.beforeAll(async ({ browser }) => {
    test.skip(
      !process.env.CI && !process.env.E2E_RUN_ESTABLISHMENT_TAXONOMY,
      'Set E2E_RUN_ESTABLISHMENT_TAXONOMY=1 with backend running to execute locally',
    );

    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);
    await createCityWithHostname(adminPage, {
      name: cityName,
      slug: citySlug,
      hostname,
      uf: 'SP',
    });
    await createFranchiseeForCity(adminPage, suffix, cityName);
    const seeded = await seedLocalTaxonomyViaFranchisee(adminPage, suffix);
    localRootName = seeded.rootName;
    localSubName = seeded.subName;
    localAttributeName = seeded.attributeName;
    await adminContext.close();
  });

  test.beforeEach(async ({ page }) => {
    await ensureOwnerSignedIn(page, cityName);
  });

  test('owner selects taxonomy and persists after reload', async ({ page }) => {
    establishmentId = await createEstablishment(
      page,
      `Est Taxonomia ${suffix}`,
      cityName,
    );
    await openProfileTab(page);

    await selectTaxonomyRoot(page, localRootName);
    await selectTaxonomySubcategory(page, localSubName);
    await page.getByLabel(localAttributeName).check();
    await fillMinimalAddress(page);
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByLabel(/^Subcategoria/)).toBeVisible({
      timeout: 15_000,
    });

    await page.reload();
    await openProfileTab(page);

    await expect(page.getByLabel(/^Categoria/)).toContainText(localRootName);
    await expect(page.getByLabel(/^Subcategoria/)).toContainText(localSubName);
    await expect(page.getByLabel(localAttributeName)).toBeChecked();

    await expectNoAxeViolations(page, { include: '#panel-perfil' });
  });

  test('subcategory required blocks save with visible message', async ({
    page,
  }) => {
    test.skip(!establishmentId, 'Requires establishment from previous test');

    await page.goto(`/estabelecimentos/${establishmentId}`);
    await openProfileTab(page);
    await selectTaxonomyRoot(page, localRootName);
    await fillMinimalAddress(page);
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(/subcategoria/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel(/^Subcategoria/)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  test('changing root clears subcategory and incompatible attributes', async ({
    page,
  }) => {
    test.skip(!establishmentId, 'Requires establishment from previous test');

    await page.goto(`/estabelecimentos/${establishmentId}`);
    await openProfileTab(page);

    await selectTaxonomyRoot(page, localRootName);
    await selectTaxonomySubcategory(page, localSubName);
    await page.getByLabel(localAttributeName).check();

    await selectTaxonomyRoot(page, 'Restaurante');

    await expect(page.getByLabel(/^Subcategoria/)).not.toBeVisible();
    await expect(page.getByLabel(localAttributeName)).not.toBeVisible();
  });
});
