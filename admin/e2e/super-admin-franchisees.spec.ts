import { test, expect } from '@playwright/test';

test.describe('Super Admin franchisees', () => {
  test('F8 smoke — franchisees list loads', async ({ page }) => {
    await page.goto('/franqueados');
    await expect(
      page.getByRole('heading', { name: 'Franqueados', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Novo franqueado' }),
    ).toHaveAttribute('href', '/franqueados/novo');
    await expect(
      page.getByRole('table').getByRole('caption'),
    ).toContainText('Lista de franqueados cadastrados');
  });
});
