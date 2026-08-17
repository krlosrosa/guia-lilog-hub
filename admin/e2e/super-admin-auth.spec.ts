import { mkdirSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

import {
  expectNoAxeViolations,
  getSuperAdminCredentials,
} from './axe-helpers';

async function submitLogin(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible({
    timeout: 15_000,
  });
}

test.describe.configure({ mode: 'serial' });

test.describe('Super Admin auth', () => {
  test('E6 — /cidades without session redirects to login', async ({ page }) => {
    await page.goto('/cidades');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('E7 — login page passes axe-core AA', async ({ page }) => {
    await page.goto('/login');
    await expectNoAxeViolations(page);
  });

  test('E3 — lockout message after repeated failures', async ({ page }) => {
    const lockoutEmail = `lockout-${Date.now()}@example.com`;
    await page.goto('/login');
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await submitLogin(page, lockoutEmail, 'wrong-password-value');
      await expect(page.locator('#login-error')).toContainText(
        'E-mail ou senha inválidos',
      );
    }
    await submitLogin(page, lockoutEmail, 'wrong-password-value');
    await expect(page.locator('#login-error')).toContainText('bloqueada', {
      timeout: 15_000,
    });
  });

  test('E2 — invalid login shows generic error', async ({ page }) => {
    const unknownEmail = `unknown-user-${Date.now()}@example.com`;
    await page.goto('/login');
    await submitLogin(page, unknownEmail, 'wrong-password-value');
    await expect(page.locator('#login-error')).toContainText(
      'E-mail ou senha inválidos',
    );
    await expect(page.locator('#login-error')).not.toContainText(unknownEmail);
  });

  test.describe('E1 — first login and password change', () => {
    test('seed login → change password → cities', async ({ page }) => {
      const { email, password, newPassword } = getSuperAdminCredentials();

      await page.goto('/login');
      await page.getByLabel('E-mail').fill(email);
      await page.getByLabel('Senha').fill(password);
      await page.getByRole('button', { name: 'Entrar' }).click();

      await expect(page).toHaveURL(/\/alterar-senha$/, { timeout: 15_000 });
      await page.getByLabel('Senha atual').fill(password);
      await page.getByLabel('Nova senha').fill(newPassword);
      await page.getByRole('button', { name: 'Salvar nova senha' }).click();

      await expect(page).toHaveURL(/\/cidades$/);
      await expect(
        page.getByRole('heading', { name: 'Cidades', level: 1 }),
      ).toBeVisible();

      mkdirSync('e2e/.auth', { recursive: true });
      await page
        .context()
        .storageState({ path: 'e2e/.auth/super-admin.json' });
    });
  });
});
