import { test, expect } from '@playwright/test';

import { expectNoAxeViolations } from './axe-helpers';

test.describe('Super Admin guide assistant', () => {
  test('loads chat test page and passes axe-core AA', async ({ page }) => {
    await page.goto('/assistente/chat-teste');
    await expect(page.getByRole('heading', { name: 'Chat de teste' })).toBeVisible();
    await expect(page.getByTestId('guide-assistant-test-chat')).toBeVisible();
    await expect(page.getByLabel('Cidade')).toBeVisible();
    await expect(page.getByLabel('Sua pergunta')).toBeVisible();
    await expect(page.getByTestId('guide-assistant-debug-panel')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('shows test mode banner and empty history hint', async ({ page }) => {
    await page.goto('/assistente/chat-teste');
    await expect(page.getByRole('status')).toContainText('Modo teste');
    await expect(page.getByRole('log', { name: 'Histórico da conversa' })).toContainText(
      'Envie uma pergunta',
    );
  });

  test('nav item links to chat test page', async ({ page }) => {
    await page.goto('/cidades');
    await page.getByRole('link', { name: 'Assistente' }).click();
    await expect(page).toHaveURL(/\/assistente\/chat-teste$/);
  });
});
