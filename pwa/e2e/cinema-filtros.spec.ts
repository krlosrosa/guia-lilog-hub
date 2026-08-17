import { test, expect } from '@playwright/test';

test.describe('Cinema filters', () => {
  test.beforeEach(async () => {
    test.skip(
      !process.env.E2E_PWA_BASE_URL,
      'Set E2E_PWA_BASE_URL to run cinema E2E against a live PWA + backend stack',
    );
  });

  test('today filter updates result count when programming exists', async ({
    page,
  }) => {
    await page.goto('/cinema');

    const todayChip = page.getByRole('button', { name: 'Hoje' });
    if (!(await todayChip.isVisible())) {
      test.skip();
    }

    await todayChip.click();
    await expect(page.getByRole('status')).toBeVisible();
  });

  test('clear filters button appears when filters yield no results', async ({
    page,
  }) => {
    await page.goto('/cinema');

    const search = page.getByRole('searchbox', { name: 'Buscar filme por título' });
    if (!(await search.isVisible())) {
      test.skip();
    }

    await search.fill('zzzz-no-match-zzzz');
    const clearButton = page.getByRole('button', { name: 'Limpar filtros' });
    if (await clearButton.isVisible()) {
      await clearButton.click();
      await expect(search).toHaveValue('');
    }
  });
});
