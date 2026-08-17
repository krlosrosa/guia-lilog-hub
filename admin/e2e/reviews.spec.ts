import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { expectNoAxeViolations } from './axe-helpers';
import {
  completeOwnerProfileIfNeeded,
  createCityWithHostname,
  mockGoogleSignIn,
  OWNER_HOST_BASE_URL,
  OWNER_HOSTNAME,
  selectCityAndSignIn,
} from './establishment-owner-helpers';

test.describe.configure({ mode: 'serial' });

test.describe('Owner reviews — /avaliacoes', () => {
  const suffix = Date.now();
  const cityName = `Reviews E2E ${suffix}`;
  const citySlug = `reviews-e2e-${suffix}`;
  const establishmentName = `Restaurante Reviews ${suffix}`;
  const emptyEstablishmentName = `Loja Sem Reviews ${suffix}`;

  let ownerContextHostAvailable = false;
  let establishmentWithReviews = '';

  test.beforeAll(async ({ browser }) => {
    test.skip(
      !process.env.CI && !process.env.E2E_RUN_REVIEWS,
      'Set E2E_RUN_REVIEWS=1 with backend + admin running to execute reviews E2E locally',
    );

    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();

    await createCityWithHostname(adminPage, {
      name: cityName,
      slug: citySlug,
      hostname: OWNER_HOSTNAME,
      uf: 'SP',
    });
    await adminContext.close();

    try {
      const probe = await fetch(`${OWNER_HOST_BASE_URL}/entrar`, {
        signal: AbortSignal.timeout(3_000),
      });
      ownerContextHostAvailable = probe.ok;
    } catch {
      ownerContextHostAvailable = false;
    }
  });

  test.beforeEach(async ({ page }) => {
    test.skip(
      !ownerContextHostAvailable,
      `Requires hosts entry for ${OWNER_HOSTNAME} → 127.0.0.1`,
    );
  });

  test('setup owner, establishments and seed reviews', async ({ page }) => {
    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);
    await completeOwnerProfileIfNeeded(page);

    await page.goto('/estabelecimentos/novo');
    await page.getByLabel('Nome do estabelecimento').fill(establishmentName);
    await page.getByRole('button', { name: 'Criar estabelecimento' }).click();
    await expect(page).toHaveURL(/\/estabelecimentos\/[0-9a-f-]{36}$/i, {
      timeout: 15_000,
    });

    establishmentWithReviews = page.url().split('/').pop() ?? '';

    await page.goto('/estabelecimentos/novo');
    await page.getByLabel('Nome do estabelecimento').fill(emptyEstablishmentName);
    await page.getByRole('button', { name: 'Criar estabelecimento' }).click();
    await expect(page).toHaveURL(/\/estabelecimentos\/[0-9a-f-]{36}$/i, {
      timeout: 15_000,
    });

    const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const backendRoot = path.resolve(adminRoot, '../backend');
    const healthResponse = await fetch('http://localhost:3002/api/health/live').catch(
      () => null,
    );

    test.skip(!healthResponse?.ok, 'Backend healthcheck failed — start backend before E2E');

    const { execSync } = await import('node:child_process');
    execSync('npm run seed:reviews', {
      cwd: backendRoot,
      env: {
        ...process.env,
        SEED_REVIEWS_ESTABLISHMENT_ID: establishmentWithReviews,
      },
      stdio: 'pipe',
    });
  });

  test('scenario 1 — overview shows reputation summary and review list', async ({
    page,
  }) => {
    await page.goto('/avaliacoes');
    await expect(page.getByTestId('reviews-view')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Avaliações' })).toBeVisible();
    await expect(page.getByTestId('review-reputation-summary')).toBeVisible();
    await expect(page.getByTestId('review-star-distribution')).toBeVisible();
    await expect(page.getByTestId('review-filter-bar')).toBeVisible();
    await expect(page.locator('[data-testid^="review-card-"]').first()).toBeVisible();
  });

  test('scenario 2 — unanswered filter shows only pending reviews', async ({
    page,
  }) => {
    await page.goto('/avaliacoes');
    await page.getByLabel('Status da resposta').click();
    await page.getByRole('option', { name: 'Não respondidas' }).click();

    await expect(page.getByText('Aguardando resposta').first()).toBeVisible();
    await expect(page.getByText('Respondida')).toHaveCount(0);
  });

  test('scenario 3 — filter with no matches shows clear filters CTA', async ({
    page,
  }) => {
    await page.goto('/avaliacoes');
    await page.getByLabel('Status da resposta').click();
    await page.getByRole('option', { name: 'Respondidas' }).click();
    await page.getByLabel('Nota').click();
    await page.getByRole('option', { name: '1 estrela' }).click();

    await expect(page.getByTestId('reviews-filter-empty-state')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeVisible();
  });

  test('scenario 4 — publish reply on pending review', async ({ page }) => {
    await page.goto('/avaliacoes');
    await page.getByLabel('Status da resposta').click();
    await page.getByRole('option', { name: 'Não respondidas' }).click();

    const replyButton = page.locator('[data-testid^="review-reply-button-"]').first();
    await replyButton.click();

    await page.getByLabel('Sua resposta pública').fill(
      'Obrigado pelo feedback! Estamos melhorando o estacionamento.',
    );
    await page.getByRole('button', { name: 'Publicar resposta' }).click();

    await expect(page.getByText('Respondida').first()).toBeVisible({ timeout: 15_000 });
  });

  test('scenario 5 — edit and remove reply', async ({ page }) => {
    await page.goto('/avaliacoes');
    await page.getByLabel('Status da resposta').click();
    await page.getByRole('option', { name: 'Respondidas' }).click();

    await page.getByRole('button', { name: 'Editar resposta' }).first().click();
    await page.getByLabel('Editar resposta').fill('Resposta atualizada pelo gestor.');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Resposta atualizada pelo gestor.')).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: 'Remover resposta' }).first().click();
    await page.getByRole('button', { name: 'Remover resposta' }).last().click();
    await expect(page.getByText('Aguardando resposta').first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('scenario 6 — validation blocks empty and over-limit reply', async ({
    page,
  }) => {
    await page.goto('/avaliacoes');
    await page.getByLabel('Status da resposta').click();
    await page.getByRole('option', { name: 'Não respondidas' }).click();

    await page.locator('[data-testid^="review-reply-button-"]').first().click();
    const submitButton = page.getByRole('button', { name: 'Publicar resposta' });
    await expect(submitButton).toBeDisabled();

    await page.getByLabel('Sua resposta pública').fill('a'.repeat(1001));
    await expect(submitButton).toBeDisabled();
  });

  test('scenario 7 — report review shows pending badge', async ({ page }) => {
    await page.goto('/avaliacoes');
    await page.locator('[data-testid^="review-report-button-"]').first().click();
    await expect(page.getByTestId('review-report-dialog')).toBeVisible();
    await page.getByRole('radio', { name: /Conteúdo ofensivo/i }).check();
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();

    await expect(page.getByText('Denúncia pendente').first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.locator('[data-testid^="review-report-button-"]').first(),
    ).toBeDisabled();
  });

  test('scenario 8 — empty establishment shows neutral indicators', async ({
    page,
  }) => {
    await page.goto('/avaliacoes');
    await page.getByTestId('reviews-establishment-select').click();
    await page.getByRole('option', { name: emptyEstablishmentName }).click();

    await expect(page.getByTestId('reviews-empty-state')).toBeVisible();
    await expect(page.getByText('Sem avaliações ainda')).toBeVisible();
    await expect(page.getByText('0,0')).toHaveCount(0);
  });

  test('scenario 10 — backend unavailable shows friendly error', async ({
    page,
  }) => {
    await page.route('**/api/v1/establishments/*/reviews**', (route) =>
      route.abort('failed'),
    );

    await page.goto('/avaliacoes');
    await expect(page.getByTestId('reviews-error-state')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Tentar novamente' }),
    ).toBeVisible();
  });

  test('axe-core — reviews page has no WCAG AA violations', async ({ page }) => {
    await page.unroute('**/api/v1/establishments/*/reviews**');
    await page.goto('/avaliacoes');
    await expect(page.getByTestId('reviews-view')).toBeVisible();
    await expectNoAxeViolations(page, { include: '[data-testid="reviews-view"]' });
  });
});
