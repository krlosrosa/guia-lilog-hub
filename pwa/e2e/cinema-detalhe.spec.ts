import { test, expect } from '@playwright/test';

test.describe('Cinema film detail', () => {
  test.beforeEach(async () => {
    test.skip(
      !process.env.E2E_PWA_BASE_URL,
      'Set E2E_PWA_BASE_URL to run cinema E2E against a live PWA + backend stack',
    );
  });

  test('opens film detail from first card when available', async ({ page }) => {
    await page.goto('/cinema');

    const firstFilmLink = page.locator('[data-component="CinemaFilmCard"]').first();
    if (!(await firstFilmLink.isVisible())) {
      test.skip();
    }

    await firstFilmLink.click();
    await expect(page.getByRole('link', { name: '← Voltar para Cinema' })).toBeVisible();
  });
});
