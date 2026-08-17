import { test, expect, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';
import {
  createCityWithHostname,
  ensureOwnerSignedIn,
  ESTABLISHMENT_DETAIL_URL,
} from './establishment-owner-helpers';

const BACKEND_BASE_URL =
  process.env.BACKEND_BASE_URL ?? 'http://localhost:3002/api';

const MOCK_VIACEP_ADDRESS = {
  logradouro: 'Rua José Bonifácio',
  bairro: 'Centro',
  localidade: 'Bauru',
  uf: 'SP',
};

const MOCK_NOMINATIM_LAT = '-22.315486';
const MOCK_NOMINATIM_LNG = '-49.063271';

type EstablishmentDetail = {
  lat: number | null;
  lng: number | null;
};

async function setupExternalApiMocks(page: Page): Promise<void> {
  await page.route('**/viacep.com.br/ws/**', async (route) => {
    const url = route.request().url();

    if (url.includes('/00000000/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ erro: true }),
      });
      return;
    }

    if (url.includes('/17010000/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_VIACEP_ADDRESS),
      });
      return;
    }

    await route.continue();
  });

  await page.route('**/brasilapi.com.br/api/cep/**', async (route) => {
    const url = route.request().url();

    if (url.includes('/17010000')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          location: {
            coordinates: {
              latitude: MOCK_NOMINATIM_LAT,
              longitude: MOCK_NOMINATIM_LNG,
            },
          },
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route('**/nominatim.openstreetmap.org/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        { lat: MOCK_NOMINATIM_LAT, lon: MOCK_NOMINATIM_LNG },
      ]),
    });
  });

  await page.route('**/*tile.openstreetmap.org/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
  });
}

async function fetchEstablishmentDetail(
  page: Page,
  establishmentId: string,
): Promise<EstablishmentDetail> {
  const cookies = await page.context().cookies();
  const accessToken = cookies.find((cookie) => cookie.name === 'access_token')
    ?.value;
  const cityContext = cookies.find((cookie) => cookie.name === 'city_context')
    ?.value;

  const response = await page.request.get(
    `${BACKEND_BASE_URL}/v1/establishments/${establishmentId}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken ?? ''}`,
        'X-City-Context': cityContext ?? '',
      },
    },
  );

  expect(response.ok()).toBeTruthy();
  const body = (await response.json()) as { establishment: EstablishmentDetail };
  return body.establishment;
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
  await expect(page).toHaveURL(ESTABLISHMENT_DETAIL_URL, {
    timeout: 15_000,
  });

  const establishmentId = page.url().split('/').pop() ?? '';
  expect(establishmentId.length).toBeGreaterThan(0);
  return establishmentId;
}

async function openProfileTab(
  page: Page,
  establishmentId: string,
  cityName: string,
): Promise<void> {
  await ensureOwnerSignedIn(page, cityName);
  await page.goto(`/estabelecimentos/${establishmentId}`);
  await expect(page.getByRole('tab', { name: 'Perfil do Negócio' })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('tab', { name: 'Perfil do Negócio' }).click();
}

async function fillAddressFromViaCep(page: Page): Promise<void> {
  await page.getByLabel('Categoria').selectOption('RESTAURANT');
  await page.getByLabel('CEP').click();
  await page.getByLabel('CEP').fill('17010000');
  await expect(page.getByLabel('Rua')).toHaveValue(MOCK_VIACEP_ADDRESS.logradouro, {
    timeout: 10_000,
  });
  await expect(page.getByLabel('Bairro')).toHaveValue(MOCK_VIACEP_ADDRESS.bairro);
  await page.getByLabel('Número').fill('120');
  await expect(
    page.getByRole('application', {
      name: /Mapa interativo para ajustar a localização/i,
    }),
  ).toBeVisible({ timeout: 15_000 });
}

async function movePinWithKeyboard(page: Page, steps = 3): Promise<string> {
  const map = page.getByRole('application', {
    name: /Mapa interativo para ajustar a localização/i,
  });
  await map.focus();

  const before = await page
    .getByText(/Lat: -?\d+\.\d{6} \/ Lng: -?\d+\.\d{6}/)
    .textContent();

  for (let index = 0; index < steps; index += 1) {
    await page.keyboard.press('ArrowRight');
  }

  const afterLocator = page.getByText(/Lat: -?\d+\.\d{6} \/ Lng: -?\d+\.\d{6}/);
  await expect(afterLocator).not.toHaveText(before ?? '', { timeout: 5_000 });
  return (await afterLocator.textContent()) ?? '';
}

test.describe.configure({ mode: 'serial', timeout: 90_000 });

test.describe('Establishment address E2E-07–E2E-14', () => {
  const suffix = Date.now();
  const cityName = `Endereco E2E ${suffix}`;
  const citySlug = `endereco-e2e-${suffix}`;
  let establishmentId = '';
  let establishmentWithCoordsId = '';
  let savedCoordinateText = '';

  test.beforeAll(async ({ browser }) => {
    const adminContext = await browser.newContext({
      storageState: 'e2e/.auth/super-admin.json',
    });
    const adminPage = await adminContext.newPage();
    await createCityWithHostname(adminPage, {
      name: cityName,
      slug: citySlug,
      hostname: `endereco-${suffix}.guia.local`,
      uf: 'SP',
    });
    await adminContext.close();
  });

  test.beforeEach(async ({ page }) => {
    await setupExternalApiMocks(page);
  });

  test('E2E-07 — ViaCEP auto-fills address and shows map', async ({ page }) => {
    establishmentId = await createEstablishment(
      page,
      `Endereco ViaCEP ${suffix}`,
      cityName,
    );
    await page.getByRole('tab', { name: 'Perfil do Negócio' }).click();
    await fillAddressFromViaCep(page);

    await expect(page.getByText(`${MOCK_VIACEP_ADDRESS.localidade} · SP`)).toBeVisible();
    await expect(page.getByLabel('CEP')).toHaveValue('17010-000');
  });

  test('E2E-08 — draggable pin updates coordinate readout', async ({ page }) => {
    test.skip(!establishmentId, 'Requires establishment from E2E-07');

    await openProfileTab(page, establishmentId, cityName);
    await fillAddressFromViaCep(page);

    const updatedCoordinates = await movePinWithKeyboard(page);
    expect(updatedCoordinates).toMatch(/Lat: -?\d+\.\d{6} \/ Lng: -?\d+\.\d{6}/);
  });

  test('E2E-09 — save without map interaction keeps coordinates null', async ({
    page,
  }) => {
    const localEstablishmentId = await createEstablishment(
      page,
      `Sem Pin ${suffix}`,
      cityName,
    );
    await openProfileTab(page, localEstablishmentId, cityName);
    await fillAddressFromViaCep(page);
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeEnabled({
      timeout: 15_000,
    });

    const establishment = await fetchEstablishmentDetail(page, localEstablishmentId);
    expect(establishment.lat).toBeNull();
    expect(establishment.lng).toBeNull();
  });

  test('E2E-10 — save after moving pin persists coordinates', async ({ page }) => {
    establishmentWithCoordsId = await createEstablishment(
      page,
      `Com Pin ${suffix}`,
      cityName,
    );
    await openProfileTab(page, establishmentWithCoordsId, cityName);
    await fillAddressFromViaCep(page);
    savedCoordinateText = await movePinWithKeyboard(page);

    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeEnabled({
      timeout: 15_000,
    });

    const establishment = await fetchEstablishmentDetail(
      page,
      establishmentWithCoordsId,
    );
    expect(establishment.lat).not.toBeNull();
    expect(establishment.lng).not.toBeNull();

    const latMatch = savedCoordinateText.match(/Lat: (-?\d+\.\d{6})/);
    const lngMatch = savedCoordinateText.match(/Lng: (-?\d+\.\d{6})/);
    expect(latMatch?.[1]).toBeDefined();
    expect(lngMatch?.[1]).toBeDefined();
    expect(establishment.lat).toBeCloseTo(Number(latMatch?.[1]), 5);
    expect(establishment.lng).toBeCloseTo(Number(lngMatch?.[1]), 5);
  });

  test('E2E-11 — remove pin and save clears coordinates', async ({ page }) => {
    test.skip(!establishmentWithCoordsId, 'Requires establishment from E2E-10');

    await openProfileTab(page, establishmentWithCoordsId, cityName);
    await expect(page.getByLabel('CEP')).toHaveValue('17010-000', {
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'Remover pin' }).click();
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeEnabled({
      timeout: 15_000,
    });

    const establishment = await fetchEstablishmentDetail(
      page,
      establishmentWithCoordsId,
    );
    expect(establishment.lat).toBeNull();
    expect(establishment.lng).toBeNull();
  });

  test('E2E-12 — reopen restores saved pin coordinates', async ({ page }) => {
    const localEstablishmentId = await createEstablishment(
      page,
      `Reabrir Pin ${suffix}`,
      cityName,
    );
    await openProfileTab(page, localEstablishmentId, cityName);
    await fillAddressFromViaCep(page);
    const coordinateText = await movePinWithKeyboard(page);

    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeEnabled({
      timeout: 15_000,
    });

    await page.reload();
    await page.getByRole('tab', { name: 'Perfil do Negócio' }).click();
    await expect(page.getByLabel('Número')).toHaveValue('120', { timeout: 10_000 });
    await expect(
      page.getByRole('application', {
        name: /Mapa interativo para ajustar a localização/i,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(coordinateText)).toBeVisible({ timeout: 15_000 });
  });

  test('E2E-13 — invalid CEP shows manual fill message', async ({ page }) => {
    const localEstablishmentId = await createEstablishment(
      page,
      `CEP Invalido ${suffix}`,
      cityName,
    );
    await openProfileTab(page, localEstablishmentId, cityName);
    await page.getByLabel('CEP').fill('00000000');

    await expect(
      page.getByText('CEP não encontrado — preencha o endereço manualmente'),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByRole('application', {
        name: /Mapa interativo para ajustar a localização/i,
      }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('E2E-14 — axe AA on address panel with map visible', async ({ page }) => {
    const localEstablishmentId = await createEstablishment(
      page,
      `Axe Endereco ${suffix}`,
      cityName,
    );
    await openProfileTab(page, localEstablishmentId, cityName);
    await fillAddressFromViaCep(page);
    await expectNoAxeViolations(page, {
      include: '[role="tabpanel"]',
    });
  });
});
