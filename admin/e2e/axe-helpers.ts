import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export const WCAG_AA_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21aa',
  'wcag22aa',
] as const;

export async function expectNoAxeViolations(
  page: Page,
  options?: { include?: string },
): Promise<void> {
  if (!process.env.CI) {
    await page.evaluate(() => {
      document
        .querySelectorAll(
          'nextjs-portal, [aria-label="Open Next.js Dev Tools"], #__next-route-announcer__',
        )
        .forEach((element) => element.remove());
    });
  }

  let builder = new AxeBuilder({ page })
    .exclude('#__next-route-announcer__')
    .exclude('nextjs-portal');

  if (options?.include) {
    builder = builder.include(options.include);
  }

  if (!process.env.CI) {
    builder.exclude('[aria-label="Open Next.js Dev Tools"]');
  }

  const results = await builder.withTags([...WCAG_AA_TAGS]).analyze();

  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.length,
    })),
  ).toEqual([]);
}

export function getSuperAdminCredentials(): {
  email: string;
  password: string;
  newPassword: string;
} {
  const email =
    process.env.E2E_SUPER_ADMIN_EMAIL ??
    process.env.SUPER_ADMIN_EMAIL ??
    'superadmin@example.com';
  const password =
    process.env.E2E_SUPER_ADMIN_PASSWORD ??
    process.env.SUPER_ADMIN_PASSWORD ??
    'change-me-strong-password';
  const newPassword =
    process.env.E2E_SUPER_ADMIN_NEW_PASSWORD ?? 'NewStrongPass1!';

  return { email, password, newPassword };
}
