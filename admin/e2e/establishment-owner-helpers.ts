import { expect, type BrowserContext, type Page } from '@playwright/test';

import { getSuperAdminCredentials } from './axe-helpers';

export const OWNER_HOSTNAME = process.env.E2E_OWNER_HOST ?? 'bauru.guia.local';
export const OWNER_HOST_BASE_URL =
  process.env.E2E_OWNER_BASE_URL ?? `http://${OWNER_HOSTNAME}:3000`;

export const SAO_PAULO_DEV_HOSTNAME = 'sao-paulo.localhost';
export const SAO_PAULO_DEV_BASE_URL = `http://${SAO_PAULO_DEV_HOSTNAME}:3000`;
export const DEFAULT_ADMIN_BASE_URL =
  process.env.E2E_BASE_URL ?? 'http://localhost:3000';

const BACKEND_API_BASE =
  process.env.BACKEND_BASE_URL ?? 'http://localhost:3002/api';

const PLAIN_LOCALHOST_ORIGIN = /^http:\/\/localhost:3000(?:\/|\?|$)/i;

/** Matches `/estabelecimentos/{uuid}` but not `/estabelecimentos/novo`. */
export const ESTABLISHMENT_DETAIL_URL =
  /\/estabelecimentos\/[0-9a-f-]{36}$/i;

export async function loginSuperAdmin(page: Page) {
  const { email, password, newPassword } = getSuperAdminCredentials();
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();

  if (await page.getByLabel('Nova senha').isVisible().catch(() => false)) {
    await page.getByLabel('Nova senha').fill(newPassword);
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  }

  await expect(page).toHaveURL(/\/cidades$/, { timeout: 15_000 });
}

export async function createCityWithHostname(
  page: Page,
  input: {
    name: string;
    slug: string;
    hostname: string;
    uf?: string;
  },
) {
  await page.goto('/cidades/nova');
  await page.getByLabel('Nome da cidade').fill(input.name);
  await page.getByLabel('UF').click();
  await page.getByRole('option', { name: input.uf ?? 'SP' }).click();
  await page.getByLabel('Slug').fill(input.slug);
  await page.getByLabel('Hostname (opcional)').fill(input.hostname);
  await page.getByRole('button', { name: 'Salvar cidade' }).click();
  await expect(page).toHaveURL(/\/cidades$/);
}

export async function mockGoogleSignIn(page: Page) {
  await page.getByRole('link', { name: /Entrar com Google|Continuar com Google/i }).click();
}

export async function completeOwnerProfileIfNeeded(page: Page) {
  if (page.url().includes('/completar-perfil')) {
    await page.getByLabel('WhatsApp / telefone').fill('(14) 98888-7777');
    await page.getByRole('button', { name: 'Continuar' }).click();
  }
}

export async function ensureOwnerSignedIn(
  page: Page,
  cityName: string,
  stateCode = 'SP',
): Promise<void> {
  await page.goto('/selecionar-cidade');
  await expect(page.getByLabel('Cidade')).toBeVisible({ timeout: 10_000 });
  await selectCityAndSignIn(page, cityName, stateCode);
}

export async function selectCityAndSignIn(
  page: Page,
  cityName: string,
  stateCode = 'SP',
) {
  const cityLabel = `${cityName} · ${stateCode}`;
  await page.getByLabel('Cidade').click();
  await page.getByRole('option', { name: cityLabel }).click();
  await expect(
    page.getByRole('link', { name: /Continuar com Google/i }),
  ).toBeVisible({ timeout: 10_000 });
  await mockGoogleSignIn(page);
  await completeOwnerProfileIfNeeded(page);
  await expect(page).toHaveURL(/\/(onboarding|estabelecimentos|completar-perfil)/, {
    timeout: 15_000,
  });
}

export async function fillEstablishmentProfileSection(page: Page) {
  await page.getByLabel(/^Categoria/).click();
  await page.getByRole('option').first().click();
  const subcategory = page.getByLabel(/^Subcategoria/);
  if (await subcategory.isVisible().catch(() => false)) {
    await subcategory.click();
    await page.getByRole('option').first().click();
  }
  await page.getByLabel('CEP').fill('17010-000');
  await page.getByLabel('Rua').fill('Rua E2E Teste');
  await page.getByLabel('Número').fill('100');
  await page.getByLabel('Bairro').fill('Centro');
}

export async function fillEstablishmentContactSection(page: Page) {
  await page.getByLabel('Telefone principal').fill('(14) 3234-5678');
}

export async function logoutOwner(page: Page) {
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/(entrar|login)/, { timeout: 15_000 });
}

/** Tracks main-frame navigations that hit plain `localhost:3000` (no city subdomain). */
export function attachPlainLocalhostGuard(page: Page): string[] {
  const violations: string[] = [];

  page.on('framenavigated', (frame) => {
    if (frame !== page.mainFrame()) {
      return;
    }

    const url = frame.url();
    if (PLAIN_LOCALHOST_ORIGIN.test(url)) {
      violations.push(url);
    }
  });

  return violations;
}

export async function gotoOwnerHost(
  page: Page,
  path: string,
  baseURL: string,
): Promise<void> {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  await page.goto(`${baseURL}${normalized}`);
}

export async function fetchCityByHostname(
  hostname: string,
): Promise<{ id: string; name: string; stateCode: string } | null> {
  const response = await fetch(
    `${BACKEND_API_BASE}/v1/cities/by-hostname/${encodeURIComponent(hostname)}`,
  );

  if (!response.ok) {
    return null;
  }

  const body = (await response.json()) as {
    city: { id: string; name: string; stateCode: string };
  };
  return body.city;
}

export async function ensureSaoPauloDevCity(
  page: Page,
  nameSuffix = Date.now(),
): Promise<{ cityName: string; slug: string }> {
  const slug = 'sao-paulo';
  const existing = await fetchCityByHostname(SAO_PAULO_DEV_HOSTNAME);

  if (existing) {
    return { cityName: existing.name, slug };
  }

  const cityName = `São Paulo E2E ${nameSuffix}`;
  await createCityWithHostname(page, {
    name: cityName,
    slug,
    hostname: SAO_PAULO_DEV_HOSTNAME,
    uf: 'SP',
  });

  return { cityName, slug };
}

export async function setCityContextCookie(
  context: BrowserContext,
  cityId: string,
  cookieDomain: string,
): Promise<void> {
  await context.addCookies([
    {
      name: 'city_context',
      value: cityId,
      domain: cookieDomain,
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    },
  ]);
}
