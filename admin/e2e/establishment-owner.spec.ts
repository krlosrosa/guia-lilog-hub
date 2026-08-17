import { test, expect } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';
import {
  attachPlainLocalhostGuard,
  completeOwnerProfileIfNeeded,
  createCityWithHostname,
  DEFAULT_ADMIN_BASE_URL,
  ensureSaoPauloDevCity,
  fetchCityByHostname,
  fillEstablishmentContactSection,
  fillEstablishmentProfileSection,
  mockGoogleSignIn,
  OWNER_HOST_BASE_URL,
  OWNER_HOSTNAME,
  SAO_PAULO_DEV_BASE_URL,
  SAO_PAULO_DEV_HOSTNAME,
  selectCityAndSignIn,
  setCityContextCookie,
  ESTABLISHMENT_DETAIL_URL,
} from './establishment-owner-helpers';

test.describe('Establishment owner journey E2E-01–E2E-09', () => {
  test.describe.configure({ mode: 'serial' });
  const suffix = Date.now();
  const cityName = `Bauru E2E ${suffix}`;
  const citySlug = `bauru-e2e-${suffix}`;
  const establishmentName = `Padaria E2E ${suffix}`;
  const duplicateSlug = `slug-e2e-${suffix}`;

  let establishmentId = '';
  let ownerContextHostAvailable = false;

  test.beforeAll(async ({ browser }) => {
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

  test('E2E-01 — hostname resolves city chip and Google sign-in', async ({
    browser,
  }) => {
    test.skip(
      !ownerContextHostAvailable,
      `Requires hosts entry for ${OWNER_HOSTNAME} → 127.0.0.1`,
    );

    const context = await browser.newContext({
      baseURL: OWNER_HOST_BASE_URL,
    });
    const page = await context.newPage();

    await page.goto('/entrar');
    await expect(
      page.getByRole('heading', { name: new RegExp(cityName) }),
    ).toBeVisible();
    await expect(page.getByText(`${cityName} · SP`)).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Entrar com Google' }),
    ).toBeVisible();

    await context.close();
  });

  test('E2E-02 — city selector, OAuth mock, complete profile', async ({
    page,
  }) => {
    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);
    await expect(page).toHaveURL(/\/(onboarding|estabelecimentos)/, {
      timeout: 15_000,
    });
  });

  test('E2E-03 — create establishment with name only shows 4 tab groups', async ({
    page,
  }) => {
    await page.goto('/estabelecimentos/novo');
    await page.getByLabel('Nome do estabelecimento').fill(establishmentName);
    await page.getByRole('button', { name: 'Criar estabelecimento' }).click();

    await expect(page).toHaveURL(ESTABLISHMENT_DETAIL_URL, {
      timeout: 15_000,
    });

    establishmentId = page.url().split('/').pop() ?? '';
    expect(establishmentId.length).toBeGreaterThan(0);

    await expect(page.getByText('Incompleto')).toBeVisible();
    await expect(
      page.getByRole('tab', { name: 'Identidade' }),
    ).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Mídia' })).toBeVisible();
    await expect(
      page.getByRole('tab', { name: 'Perfil do Negócio' }),
    ).toBeVisible();
    await expect(
      page.getByRole('tab', { name: 'Horário e Contato' }),
    ).toBeVisible();
  });

  test('E2E-05 — logout preserves partial data and Continuar cadastro CTA', async ({
    page,
    browser,
  }) => {
    test.skip(!establishmentId, 'Requires establishment from E2E-03');

    await page.goto(`/estabelecimentos/${establishmentId}`);
    await page.getByRole('tab', { name: 'Perfil do Negócio' }).click();
    await fillEstablishmentProfileSection(page);
    await page.getByRole('button', { name: 'Salvar e continuar →' }).click();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/(entrar|selecionar-cidade)/, {
      timeout: 15_000,
    });

    const freshContext = await browser.newContext();
    const freshPage = await freshContext.newPage();
    await freshPage.goto('/selecionar-cidade');
    await selectCityAndSignIn(freshPage, cityName);
    await freshPage.goto('/estabelecimentos');

    const row = freshPage.getByRole('row').filter({
      has: freshPage.getByRole('cell', { name: establishmentName, exact: true }),
    });
    await expect(
      freshPage.getByRole('link', { name: 'Continuar cadastro' }),
    ).toBeVisible();
    await row.getByRole('link', { name: 'Continuar cadastro' }).click();
    await expect(freshPage.getByLabel('CEP')).toHaveValue('17010-000');

    await freshContext.close();
  });

  test('E2E-04 — contact completes cadastro and listing shows Completo', async ({
    page,
  }) => {
    test.skip(!establishmentId, 'Requires establishment from E2E-03');

    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);

    await page.goto(`/estabelecimentos/${establishmentId}`);
    await page.getByRole('tab', { name: 'Horário e Contato' }).click();
    await fillEstablishmentContactSection(page);
    await page.getByRole('button', { name: 'Salvar e continuar →' }).click();

    await page.goto('/estabelecimentos');
    const row = page.getByRole('row').filter({
      has: page.getByRole('cell', { name: establishmentName, exact: true }),
    });
    await expect(row.getByText('Completo')).toBeVisible();
  });

  test('E2E-06 — complete establishment uses same editor route without wizard', async ({
    page,
  }) => {
    test.skip(!establishmentId, 'Requires establishment from E2E-03');

    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);
    await page.goto(`/estabelecimentos/${establishmentId}`);
    await expect(page.getByText('Completo')).toBeVisible();
    await expect(page.getByText(/Editar/)).toBeVisible();
    await expect(
      page.getByText('Nada é perdido: cada seção é salva'),
    ).not.toBeVisible();
  });

  test('E2E-07 — duplicate slug shows clear error', async ({ page }) => {
    test.skip(!establishmentId, 'Requires establishment from E2E-03');

    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);

    await page.goto('/estabelecimentos/novo');
    await page.getByLabel('Nome do estabelecimento').fill(`Outro ${suffix}`);
    await page.getByRole('button', { name: 'Criar estabelecimento' }).click();
    await expect(page).toHaveURL(ESTABLISHMENT_DETAIL_URL, {
      timeout: 15_000,
    });

    const secondId = page.url().split('/').pop() ?? '';
    await page.getByRole('tab', { name: 'Identidade' }).click();
    await page.getByLabel('Endereço na web').fill(duplicateSlug);
    await page.getByRole('button', { name: 'Salvar' }).click();

    await page.goto(`/estabelecimentos/${establishmentId}`);
    await page.getByRole('tab', { name: 'Identidade' }).click();
    await page.getByLabel('Endereço na web').fill(duplicateSlug);
    await page.getByRole('button', { name: 'Salvar' }).click();

    await expect(page.getByText(/endereço na web já está em uso/i)).toBeVisible();

    await page.goto(`/estabelecimentos/${secondId}`);
    await page.getByRole('tab', { name: 'Identidade' }).click();
    await page.getByLabel('Endereço na web').fill(`${duplicateSlug}-ok`);
    await page.getByRole('button', { name: 'Salvar' }).click();
  });

  test('E2E-08 — owner cannot access /franqueados', async ({ page }) => {
    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);

    await page.goto('/franqueados');
    await expect(
      page.getByRole('heading', { name: 'Acesso negado' }),
    ).toBeVisible();
  });

  test('E2E-09 — axe AA on /entrar and /estabelecimentos', async ({
    browser,
    page,
  }) => {
    if (ownerContextHostAvailable) {
      const hostContext = await browser.newContext({
        baseURL: OWNER_HOST_BASE_URL,
      });
      const hostPage = await hostContext.newPage();
      await hostPage.goto('/entrar');
      await expectNoAxeViolations(hostPage);
      await hostContext.close();
    } else {
      await page.goto('/selecionar-cidade');
      await expectNoAxeViolations(page);
    }

    await page.goto('/selecionar-cidade');
    await selectCityAndSignIn(page, cityName);
    await page.goto('/estabelecimentos');
    await expectNoAxeViolations(page);
  });
});

test.describe('OAuth subdomain fix E2E-012', () => {
  const suffix = Date.now();
  const decoyCityName = `Huga Residual E2E ${suffix}`;
  const decoySlug = `huga-residual-${suffix}`;

  let saoPauloCityName = '';
  let decoyCityId = '';

  test.beforeAll(async ({ browser }) => {
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();

    const saoPaulo = await ensureSaoPauloDevCity(adminPage, suffix);
    saoPauloCityName = saoPaulo.cityName;

    await createCityWithHostname(adminPage, {
      name: decoyCityName,
      slug: decoySlug,
      hostname: `${decoySlug}.localhost`,
      uf: 'SP',
    });

    const decoyCity = await fetchCityByHostname(`${decoySlug}.localhost`);
    decoyCityId = decoyCity?.id ?? '';

    await adminContext.close();
  });

  test('E2E-012-01 — mock Google login stays on sao-paulo.localhost', async ({
    browser,
  }) => {
    test.skip(!saoPauloCityName, 'Requires São Paulo dev city');

    const context = await browser.newContext({
      baseURL: SAO_PAULO_DEV_BASE_URL,
    });
    const page = await context.newPage();
    const plainLocalhostNavigations = attachPlainLocalhostGuard(page);

    await page.goto('/entrar');
    await expect(
      page.getByRole('heading', { name: new RegExp(saoPauloCityName) }),
    ).toBeVisible();
    await mockGoogleSignIn(page);
    await completeOwnerProfileIfNeeded(page);

    await expect(page).toHaveURL(
      new RegExp(`^${SAO_PAULO_DEV_BASE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`),
      { timeout: 15_000 },
    );
    expect(plainLocalhostNavigations).toEqual([]);

    await context.close();
  });

  test('E2E-012-02 — hostname city wins over stale city_context cookie', async ({
    browser,
  }) => {
    test.skip(!saoPauloCityName || !decoyCityId, 'Requires test cities');

    const context = await browser.newContext({
      baseURL: SAO_PAULO_DEV_BASE_URL,
    });
    await setCityContextCookie(context, decoyCityId, SAO_PAULO_DEV_HOSTNAME);
    const page = await context.newPage();

    await page.goto('/entrar');
    await expect(
      page.getByRole('heading', { name: new RegExp(saoPauloCityName) }),
    ).toBeVisible();
    await expect(page.getByText(decoyCityName)).not.toBeVisible();
    await expect(page.getByText(`${decoyCityName} · SP`)).not.toBeVisible();

    await context.close();
  });

  test('E2E-012-03 — plain localhost /entrar redirects to city selector', async ({
    browser,
  }) => {
    test.skip(!decoyCityId, 'Requires decoy city');

    const context = await browser.newContext({
      baseURL: DEFAULT_ADMIN_BASE_URL,
    });
    await setCityContextCookie(context, decoyCityId, 'localhost');
    const page = await context.newPage();

    await page.goto('/entrar');
    await expect(page).toHaveURL(/\/selecionar-cidade$/, { timeout: 10_000 });
    await expect(page.getByLabel('Cidade')).toBeVisible();

    await context.close();
  });

  test('E2E-012-04 — invalid OAuth state shows login error alert', async ({
    browser,
  }) => {
    test.skip(!saoPauloCityName, 'Requires São Paulo dev city');

    const context = await browser.newContext({
      baseURL: SAO_PAULO_DEV_BASE_URL,
    });
    const page = await context.newPage();

    await page.goto(
      `${SAO_PAULO_DEV_BASE_URL}/api/auth/google/callback?code=mock-google-code&state=invalid-state`,
    );
    await expect(page).toHaveURL(/\/entrar\?error=oauth/, { timeout: 10_000 });
    await expect(page.getByRole('alert')).toContainText(
      'Falha ao concluir o login com o Google',
    );

    await context.close();
  });
});