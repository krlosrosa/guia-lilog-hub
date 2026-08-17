import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

const adminRoot = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile(path.resolve(adminRoot, '../backend/.env.local'));

const authStatePath = path.join(adminRoot, 'e2e/.auth/super-admin.json');
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.mjs',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.05,
    },
  },
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'auth',
      testMatch: /super-admin-auth\.spec\.ts/,
    },
    {
      name: 'cities',
      testMatch: /super-admin-cities\.spec\.ts/,
      dependencies: ['auth'],
      use: {
        ...(existsSync(authStatePath)
          ? { storageState: authStatePath }
          : {}),
      },
    },
    {
      name: 'franchisees',
      testMatch: /(?:super-admin-)?franchisees\.spec\.ts/,
      dependencies: ['auth'],
      use: {
        ...(existsSync(authStatePath)
          ? { storageState: authStatePath }
          : {}),
      },
    },
    {
      name: 'establishment-owner',
      testMatch: /establishment-owner\.spec\.ts/,
      dependencies: ['auth'],
    },
    {
      name: 'address',
      testMatch: /establishment-address\.spec\.ts/,
      dependencies: ['auth'],
    },
    {
      name: 'billing',
      testMatch: /billing\/.*\.spec\.ts/,
      use: {
        ...(existsSync(authStatePath)
          ? { storageState: authStatePath }
          : {}),
      },
    },
    {
      name: 'marketing',
      testMatch: /marketing-campaigns\.spec\.ts/,
      dependencies: ['auth'],
      use: {
        ...(existsSync(authStatePath)
          ? { storageState: authStatePath }
          : {}),
      },
    },
    {
      name: 'media-s3',
      testMatch: /media-upload-s3\.spec\.ts/,
      dependencies: ['auth'],
    },
    {
      name: 'reviews',
      testMatch: /reviews\.spec\.ts/,
      dependencies: ['auth', 'establishment-owner'],
    },
    {
      name: 'guide-assistant',
      testMatch: /super-admin-guide-assistant\.spec\.ts/,
      dependencies: ['auth'],
      use: {
        ...(existsSync(authStatePath)
          ? { storageState: authStatePath }
          : {}),
      },
    },
  ],
});
