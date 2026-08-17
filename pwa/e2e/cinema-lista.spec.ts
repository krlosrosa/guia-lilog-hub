import { test, expect } from '@playwright/test';

test.describe('Cinema PWA', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !process.env.E2E_PWA_BASE_URL,
      'Set E2E_PWA_BASE_URL to run cinema E2E against a live PWA + backend stack',
    );

    await page.goto('/cinema');
  });

  test('shows cinema tab navigation', async ({ page }) => {
    await expect(
      page.getByRole('navigation', { name: 'Navegação PWA' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Cinema' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('shows cinema heading or empty state', async ({ page }) => {
    const heading = page.getByRole('heading', { name: 'Cinema' });
    const emptyState = page.getByRole('heading', {
      name: 'Sem programação nesta semana',
    });

    await expect(heading.or(emptyState)).toBeVisible();
  });

  test('search input is available when programming exists', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Buscar filme por título' });
    if (await search.isVisible()) {
      await search.fill('Filme');
      await expect(page.getByRole('status')).toBeVisible();
    }
  });
});
