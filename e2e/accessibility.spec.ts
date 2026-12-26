import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = [
  '/',
  '/quickstart',
  '/contracts/create-vault',
  '/contracts/coverage',
  '/contracts/errors',
  '/contracts/events',
  '/contracts/get-vault',
  '/api-reference/overview',
  '/api-reference/idempotency',
  '/api-reference/payment-links',
  '/api-reference/webhooks',
  '/payroll/merkle-payroll',
  '/payroll/multisig-payroll',
  '/concepts/disputes-and-escrow',
  '/subscriptions/dunning',
  '/api-reference/analytics',
  '/subscriptions/billing-cycles',
  '/checkout/widget',
];

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const path of pages) {
      test(`${path} has no WCAG A or AA violations`, async ({ page }) => {
        await page.goto(path);
        // Diagrams are drawn after the page loads.
        await page.waitForLoadState('networkidle');
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(
          violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`),
        ).toEqual([]);
      });
    }
  });
}
