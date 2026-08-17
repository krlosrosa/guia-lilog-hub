import { test, expect, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';

test.describe.configure({ mode: 'serial' });

async function createFranchiseeAndLogin(page: Page, suffix: number) {
  await page.goto('/cidades/nova');
  await page.getByLabel('Nome da cidade').fill(`Cinema City ${suffix}`);
  await page.getByLabel('UF').click();
  await page.getByRole('option', { name: 'SP' }).click();
  await page.getByLabel('Slug').fill(`cinema-city-${suffix}`);
  await page.getByRole('button', { name: 'Salvar cidade' }).click();

  await page.goto('/franqueados/novo');
  await page.getByLabel('Nome completo').fill(`Franqueado Cinema ${suffix}`);
  await page
    .getByLabel('E-mail', { exact: true })
    .fill(`franq-cinema-${suffix}@example.com`);
  await page.getByLabel('Telefone').fill('(14) 97777-0000');
  await page.getByLabel(/Taxa de comissão/).fill('10');
  await page.getByLabel('Cidade vinculada').click();
  await page
    .getByRole('option', { name: `Cinema City ${suffix} — SP` })
    .click();
  await page.getByRole('button', { name: 'Salvar franqueado' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Franqueado cadastrado' }),
  ).toBeVisible();

  const tempPassword = await page.getByLabel('Senha temporária').inputValue();
  await page.getByRole('button', { name: 'Ir para listagem' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();

  await page.goto('/login');
  await page.getByLabel('E-mail').fill(`franq-cinema-${suffix}@example.com`);
  await page.getByLabel('Senha').fill(tempPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });

  const newPassword = `Franq${suffix}!Aa1`;
  await page.getByLabel('Senha atual').fill(tempPassword);
  await page.getByLabel('Nova senha').fill(newPassword);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
}

test.describe('Agenda de Cinema — franchisee portal', () => {
  const suffix = Date.now();
  const cinemaName = `Cine Avulso ${suffix}`;
  const adorocinemaProgrammingUrl =
    'https://www.adorocinema.com/programacao/cinema-F0889/';

  test.beforeEach(async ({ page }) => {
    test.skip(
      !process.env.CI && !process.env.E2E_RUN_CINEMA_AGENDA,
      'Set E2E_RUN_CINEMA_AGENDA=1 with backend running to execute agenda-cinema E2E locally',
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

  test('list shows empty state with accessible shell', async ({ page }) => {
    await page.goto('/agenda-cinema');
    await expect(
      page.getByRole('heading', { name: 'Agenda de Cinema' }),
    ).toBeVisible();
    await expect(
      page.getByText('Nenhum cinema cadastrado'),
    ).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('week navigation updates URL search param', async ({ page }) => {
    await page.goto('/agenda-cinema');
    await expect(
      page.getByRole('button', { name: 'Próxima semana' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Próxima semana' }).click();
    await expect(page).toHaveURL(/semana=\d{4}-\d{2}-\d{2}/);

    const nextWeekUrl = page.url();
    await page.getByRole('button', { name: 'Semana anterior' }).click();
    expect(page.url()).not.toBe(nextWeekUrl);

    await expectNoAxeViolations(page);
  });

  test('registers standalone cinema and shows it in the list', async ({
    page,
  }) => {
    await page.goto('/agenda-cinema/novo');
    await expect(
      page.getByRole('heading', { name: 'Cadastrar cinema' }),
    ).toBeVisible();

    await page.getByRole('radio', { name: /Cinema avulso/i }).click();
    await page.getByLabel('Nome do cinema').fill(cinemaName);
    await page.getByLabel(/Endereço/i).fill('Rua Teste, 100');
    await page
      .getByLabel('Link de programação (AdoroCinema)')
      .fill(adorocinemaProgrammingUrl);
    await page.getByRole('button', { name: 'Salvar cinema' }).click();

    await expect(page).toHaveURL(/\/agenda-cinema/, { timeout: 15_000 });
    await expect(page.getByText(cinemaName)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Sem agenda')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('shows duplicate name error on field', async ({ page }) => {
    await page.goto('/agenda-cinema');
    if (!(await page.getByText(cinemaName).isVisible())) {
      await page.getByRole('link', { name: 'Novo cinema' }).click();
      await page.getByRole('radio', { name: /Cinema avulso/i }).click();
      await page.getByLabel('Nome do cinema').fill(cinemaName);
      await page
        .getByLabel('Link de programação (AdoroCinema)')
        .fill(adorocinemaProgrammingUrl);
      await page.getByRole('button', { name: 'Salvar cinema' }).click();
      await expect(page).toHaveURL(/\/agenda-cinema/, { timeout: 15_000 });
    }

    await page.goto('/agenda-cinema/novo');
    await page.getByRole('radio', { name: /Cinema avulso/i }).click();
    await page.getByLabel('Nome do cinema').fill(cinemaName);
    await page
      .getByLabel('Link de programação (AdoroCinema)')
      .fill(adorocinemaProgrammingUrl);
    await page.getByRole('button', { name: 'Salvar cinema' }).click();

    await expect(
      page.getByText('Já existe um cinema com este nome nesta cidade.'),
    ).toBeVisible({ timeout: 15_000 });
    await expectNoAxeViolations(page);
  });

  test('rejects non-AdoroCinema programming URL on register', async ({ page }) => {
    await page.goto('/agenda-cinema/novo');
    await page.getByRole('radio', { name: /Cinema avulso/i }).click();
    await page.getByLabel('Nome do cinema').fill(`Cine Inválido ${suffix}`);
    await page
      .getByLabel('Link de programação (AdoroCinema)')
      .fill('https://cinema.example.com/programacao');
    await page.getByRole('button', { name: 'Salvar cinema' }).click();

    await expect(
      page.getByText(
        'Informe o link de programação do AdoroCinema (adorocinema.com/programacao/cinema-XXXX).',
      ),
    ).toBeVisible({ timeout: 15_000 });
    await expectNoAxeViolations(page);
  });

  test('collection flow reaches review with saved AdoroCinema link', async ({
    page,
  }) => {
    test.skip(
      !process.env.E2E_FAKE_CINEMA_SOURCES &&
        !process.env.CI &&
        process.env.E2E_RUN_CINEMA_AGENDA !== '1',
      'Requires backend with sync queue and optional E2E_FAKE_CINEMA_SOURCES',
    );

    await page.goto('/agenda-cinema');
    await page.getByRole('link', { name: 'Novo cinema' }).click();
    await page.getByRole('radio', { name: /Cinema avulso/i }).click();
    const collectCinema = `Cine Coleta ${suffix}`;
    await page.getByLabel('Nome do cinema').fill(collectCinema);
    await page
      .getByLabel('Link de programação (AdoroCinema)')
      .fill(adorocinemaProgrammingUrl);
    await page.getByRole('button', { name: 'Salvar cinema' }).click();
    await expect(page).toHaveURL(/\/agenda-cinema/, { timeout: 15_000 });

    await page.getByRole('button', { name: 'Coletar programação' }).click();
    await expect(page).toHaveURL(/\/coletar/, { timeout: 15_000 });
    await expect(
      page.getByRole('heading', { name: 'Coletar programação' }),
    ).toBeVisible();
    await expect(
      page.getByTestId('collection-saved-programming-url'),
    ).toHaveValue(adorocinemaProgrammingUrl);

    await page.getByRole('button', { name: 'Coletar' }).click();

    await expect(
      page.getByTestId('collection-progress-panel'),
    ).toBeVisible({ timeout: 15_000 });

    await expect(page).toHaveURL(/\/revisao/, { timeout: 60_000 });
    await expect(
      page.getByRole('heading', { name: 'Revisar programação' }),
    ).toBeVisible();
    await expect(page.getByText(/Adapter do site|IA/).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('review save and finalize update list status', async ({ page }) => {
    test.skip(
      !process.env.E2E_FAKE_CINEMA_SOURCES &&
        !process.env.CI &&
        process.env.E2E_RUN_CINEMA_AGENDA !== '1',
      'Requires backend with sync queue and optional E2E_FAKE_CINEMA_SOURCES',
    );

    await page.goto('/agenda-cinema');
    const collectCinema = `Cine Review ${suffix}`;
    await page.getByRole('link', { name: 'Novo cinema' }).click();
    await page.getByRole('radio', { name: /Cinema avulso/i }).click();
    await page.getByLabel('Nome do cinema').fill(collectCinema);
    await page
      .getByLabel('Link de programação (AdoroCinema)')
      .fill(adorocinemaProgrammingUrl);
    await page.getByRole('button', { name: 'Salvar cinema' }).click();
    await expect(page).toHaveURL(/\/agenda-cinema/, { timeout: 15_000 });

    await page.getByRole('button', { name: 'Coletar programação' }).click();
    await page.getByRole('button', { name: 'Coletar' }).click();
    await expect(page).toHaveURL(/\/revisao/, { timeout: 60_000 });

    await page.getByRole('button', { name: 'Salvar agenda' }).click();
    await expect(
      page.getByText('Agenda salva como rascunho.'),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Finalizar' }).click();
    await expect(page).toHaveURL(/\/agenda-cinema/, { timeout: 15_000 });
    await expect(page.getByText('Finalizada')).toBeVisible({ timeout: 15_000 });
    await expectNoAxeViolations(page);
  });
});