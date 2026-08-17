import { chromium } from '@playwright/test';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const authStatePath = path.join(adminRoot, 'e2e/.auth/super-admin.json');
const outDir = path.join(adminRoot, 'qa-evidence');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();

const publicContext = await browser.newContext();
const publicPage = await publicContext.newPage();
await publicPage.goto('http://localhost:3000/login');
await publicPage.screenshot({ path: path.join(outDir, 'login.png'), fullPage: true });
await publicContext.close();

const authedContext = await browser.newContext(
  existsSync(authStatePath) ? { storageState: authStatePath } : {},
);
const page = await authedContext.newPage();

await page.goto('http://localhost:3000/cidades');
await page.screenshot({ path: path.join(outDir, 'cidades.png'), fullPage: true });

await page.goto('http://localhost:3000/cidades/nova');
await page.screenshot({ path: path.join(outDir, 'cidades-nova.png'), fullPage: true });

const editLink = page.getByRole('link', { name: 'Editar' }).first();
await page.goto('http://localhost:3000/cidades');
if (await editLink.isVisible().catch(() => false)) {
  await editLink.click();
  await page.waitForURL(/editar$/);
  await page.screenshot({ path: path.join(outDir, 'cidades-editar.png'), fullPage: true });
}

await authedContext.close();
await browser.close();
console.log('Screenshots saved to', outDir);
