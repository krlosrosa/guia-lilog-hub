import { test, expect } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';
import {
  createCityWithHostname,
  ensureOwnerSignedIn,
  ESTABLISHMENT_DETAIL_URL,
  loginSuperAdmin,
} from './establishment-owner-helpers';

const RUN_AI_E2E = process.env.E2E_RUN_AI_SUGGESTIONS === 'true';

test.describe('Establishment AI field suggestions', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 });
  test.skip(!RUN_AI_E2E, 'Set E2E_RUN_AI_SUGGESTIONS=true with mocked backend AI');

  const suffix = Date.now();
  const cityName = `AI E2E ${suffix}`;
  const citySlug = `ai-e2e-${suffix}`;
  const establishmentName = `Loja IA ${suffix}`;

  let establishmentId = '';

  test.beforeAll(async ({ browser }) => {
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await loginSuperAdmin(adminPage);
    await createCityWithHostname(adminPage, {
      name: cityName,
      slug: citySlug,
      hostname: `ai-e2e-${suffix}.guia.local`,
      uf: 'SP',
    });
    await adminContext.close();
  });

  test('creates establishment for AI flows', async ({ page }) => {
    await ensureOwnerSignedIn(page, cityName);
    await page.goto('/estabelecimentos/novo');
    await page.getByLabel('Nome do estabelecimento').fill(establishmentName);
    await page.getByRole('button', { name: 'Criar estabelecimento' }).click();
    await expect(page).toHaveURL(ESTABLISHMENT_DETAIL_URL, { timeout: 15_000 });
    establishmentId = page.url().split('/').pop() ?? '';
  });

  test('description — generate, edit, accept and save', async ({ page }) => {
    test.skip(!establishmentId, 'Requires establishment');

    await ensureOwnerSignedIn(page, cityName);
    await page.goto(`/estabelecimentos/${establishmentId}`);

    await page.getByRole('button', { name: 'Sugerir com IA' }).click();
    const dialog = page.getByTestId('ai-suggestion-dialog');
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, dialog);

    await page.getByTestId('ai-suggestion-prompt').fill(
      'Padaria artesanal no centro com pães frescos',
    );
    await page.getByTestId('ai-suggestion-generate').click();
    await expect(page.getByTestId('ai-description-preview')).toBeVisible({
      timeout: 30_000,
    });

    const preview = page.getByTestId('ai-description-preview');
    await preview.fill('Padaria artesanal atualizada pela IA.');
    await page.getByTestId('ai-suggestion-accept').click();
    await expect(dialog).not.toBeVisible();

    await expect(page.getByLabel('Descrição')).toHaveValue(
      'Padaria artesanal atualizada pela IA.',
    );

    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByLabel('Descrição')).toHaveValue(
      'Padaria artesanal atualizada pela IA.',
    );
  });

  test('description — discard keeps form unchanged', async ({ page }) => {
    test.skip(!establishmentId, 'Requires establishment');

    await ensureOwnerSignedIn(page, cityName);
    await page.goto(`/estabelecimentos/${establishmentId}`);
    const before = await page.getByLabel('Descrição').inputValue();

    await page.getByRole('button', { name: 'Sugerir com IA' }).click();
    await page.getByTestId('ai-suggestion-prompt').fill('Outra descrição qualquer');
    await page.getByTestId('ai-suggestion-generate').click();
    await expect(page.getByTestId('ai-description-preview')).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole('button', { name: 'Descartar' }).click();
    await expect(page.getByTestId('ai-suggestion-dialog')).not.toBeVisible();
    await expect(page.getByLabel('Descrição')).toHaveValue(before);
  });

  test('taxonomy — accept applies selection on profile tab', async ({ page }) => {
    test.skip(!establishmentId, 'Requires establishment');

    await ensureOwnerSignedIn(page, cityName);
    await page.goto(`/estabelecimentos/${establishmentId}`);
    await page.getByRole('tab', { name: 'Perfil do Negócio' }).click();

    await page.getByRole('button', { name: 'Sugerir categoria com IA' }).click();
    await page.getByTestId('ai-suggestion-prompt').fill(
      'Restaurante de comida caseira no centro',
    );
    await page.getByTestId('ai-suggestion-generate').click();
    await expect(page.getByTestId('ai-taxonomy-preview')).toBeVisible({
      timeout: 30_000,
    });
    await page.getByTestId('ai-suggestion-accept').click();

    await expect(page.getByLabel('Categoria')).not.toHaveValue('');
  });

  test('hours — accept applies schedule on hours tab', async ({ page }) => {
    test.skip(!establishmentId, 'Requires establishment');

    await ensureOwnerSignedIn(page, cityName);
    await page.goto(`/estabelecimentos/${establishmentId}`);
    await page.getByRole('tab', { name: 'Horário e Contato' }).click();

    await page.getByRole('button', { name: 'Sugerir horário com IA' }).click();
    await page.getByTestId('ai-suggestion-prompt').fill(
      'Segunda a sexta 9 às 18, sábado até meio-dia, domingo fechado',
    );
    await page.getByTestId('ai-suggestion-generate').click();
    await expect(page.getByTestId('ai-hours-preview')).toBeVisible({
      timeout: 30_000,
    });
    await page.getByTestId('ai-suggestion-accept').click();

    await expect(page.getByText('Segunda')).toBeVisible();
    await expect(page.getByText('09:00')).toBeVisible();
  });
});
