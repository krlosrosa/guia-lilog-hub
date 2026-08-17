import { test, expect } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';

test.describe('Super Admin cities', () => {
  test('E7 — cities list passes axe-core AA', async ({ page }) => {
    await page.goto('/cidades');
    await expectNoAxeViolations(page);
  });

  test.describe.serial('E4 — create, list, edit, toggle', () => {
    const suffix = Date.now();
    const cityName = `Cidade E2E ${suffix}`;
    const citySlug = `cidade-e2e-${suffix}`;

    test('creates a city and shows it in the list', async ({ page }) => {
      await page.goto('/cidades/nova');
      await page.getByLabel('Nome').fill(cityName);
      await page.getByLabel('UF').click();
      await page.getByRole('option', { name: 'SP' }).click();
      await page.getByLabel('Slug').fill(citySlug);
      await page.getByLabel(/Hostname/).fill(`sp-${suffix}.guia.com.br`);
      await page.getByRole('button', { name: 'Salvar' }).click();
      await expect(page).toHaveURL(/\/cidades$/);
      await expect(page.getByRole('cell', { name: cityName, exact: true })).toBeVisible();
      await expect(page.getByRole('cell', { name: citySlug, exact: true })).toBeVisible();
    });

    test('edits city name from the list', async ({ page }) => {
      await page.goto('/cidades');
      const row = page
        .getByRole('row')
        .filter({
          has: page.getByRole('cell', { name: cityName, exact: true }),
        });
      await row.getByRole('link', { name: 'Editar' }).click();
      await expect(page).toHaveURL(/\/editar$/);
      const updatedName = `${cityName} Editada`;
      const nameInput = page.getByLabel('Nome');
      await nameInput.click();
      await nameInput.fill('');
      await nameInput.fill(updatedName);
      await expect(page.getByLabel('Slug')).toHaveValue(citySlug);
      await page.getByRole('button', { name: 'Salvar' }).click();
      await expect(page).toHaveURL(/\/cidades$/, { timeout: 15_000 });
      await expect(
        page.getByRole('cell', { name: updatedName, exact: true }),
      ).toBeVisible();
    });

    test('toggles city inactive with badge', async ({ page }) => {
      const editedCityName = `${cityName} Editada`;
      await page.goto('/cidades');
      const row = page.getByRole('row').filter({
        has: page.getByRole('cell', { name: editedCityName, exact: true }),
      });
      await row.getByRole('button', { name: /Desativar/ }).click();
      await expect(row.getByText('Inativa')).toBeVisible();
    });
  });

  test('E5 — duplicate city shows alert', async ({ page }) => {
    const suffix = Date.now();
    const duplicateName = `Dup ${suffix}`;
    const firstSlug = `dup-${suffix}-rj`;
    await page.goto('/cidades/nova');
    await page.getByLabel('Nome').fill(duplicateName);
    await page.getByLabel('UF').click();
    await page.getByRole('option', { name: 'RJ' }).click();
    await page.getByLabel('Slug').fill(firstSlug);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page).toHaveURL(/\/cidades$/);

    await page.goto('/cidades/nova');
    await page.getByLabel('Nome').fill(duplicateName);
    await page.getByLabel('UF').click();
    await page.getByRole('option', { name: 'RJ' }).click();
    await page.getByLabel('Slug').fill(`${firstSlug}-2`);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.locator('#city-duplicate-error')).toContainText(
      'Já existe uma cidade com este nome e UF',
    );
  });

  test('E5 — duplicate slug shows alert', async ({ page }) => {
    const suffix = Date.now();
    const duplicateSlug = `dup-slug-${suffix}`;
    await page.goto('/cidades/nova');
    await page.getByLabel('Nome').fill(`Cidade A ${suffix}`);
    await page.getByLabel('UF').click();
    await page.getByRole('option', { name: 'MG' }).click();
    await page.getByLabel('Slug').fill(duplicateSlug);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page).toHaveURL(/\/cidades$/);

    await page.goto('/cidades/nova');
    await page.getByLabel('Nome').fill(`Cidade B ${suffix}`);
    await page.getByLabel('UF').click();
    await page.getByRole('option', { name: 'ES' }).click();
    await page.getByLabel('Slug').fill(duplicateSlug);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.locator('#city-slug-duplicate-error')).toContainText(
      'Já existe uma cidade com este slug',
    );
  });

  test('E7 — city forms pass axe-core AA', async ({ page }) => {
    await page.goto('/cidades/nova');
    await expectNoAxeViolations(page);

    await page.goto('/cidades');
    const editLink = page.getByRole('link', { name: 'Editar' }).first();
    if (await editLink.isVisible()) {
      await editLink.click();
      await expect(page).toHaveURL(/\/editar$/);
      await expectNoAxeViolations(page);
    }
  });
});
