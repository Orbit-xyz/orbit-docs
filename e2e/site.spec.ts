import { expect, test } from '@playwright/test';
import { hydrated } from './hydrated';

test('search opens with the keyboard and finds a page', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('dialog').getByRole('combobox').fill('batch_disburse');
  await expect(page.getByRole('dialog').getByText('batch_disburse').first()).toBeVisible({
    timeout: 15_000, // The server builds the search index on the first request.
  });
});

test('unknown pages show the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page', { waitUntil: 'networkidle' });
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('unit converter converts both ways', async ({ page }) => {
  await page.goto('/subscriptions/billing-cycles', { waitUntil: 'networkidle' });
  await (await hydrated(page.locator('#orbit-usdc-input'))).fill('12.5');
  await expect(page.locator('#orbit-raw-input')).toHaveValue('125000000');
  await page.locator('#orbit-raw-input').fill('10000000');
  await expect(page.locator('#orbit-usdc-input')).toHaveValue('1');
});

test('API playground sends the selected request and shows the response', async ({ page }) => {
  await page.route('http://localhost:3001/**', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      json: { live: true },
    }),
  );
  await page.goto('/api-reference/overview', { waitUntil: 'networkidle' });
  await (await hydrated(page.getByLabel('Filter OpenAPI endpoints'))).fill('/health/live');
  await page.getByRole('button', { name: /\/health\/live/ }).first().click();
  const request = page.waitForRequest('http://localhost:3001/health/live');
  await page.getByRole('button', { name: /send/i }).click();
  await request;
  await expect(page.getByText(/"live": true/).first()).toBeVisible();
});

test('widget configurator updates the generated snippet', async ({ page }) => {
  await page.goto('/checkout/widget', { waitUntil: 'networkidle' });
  await (await hydrated(page.locator('#wc-plan'))).fill('plan-from-e2e-test');
  await expect(page.locator('pre', { hasText: 'plan-from-e2e-test' }).first()).toBeVisible();
});

test('coverage pages list documented and missing entries', async ({ page }) => {
  await page.goto('/contracts/coverage', { waitUntil: 'networkidle' });
  await expect(page.getByRole('cell').getByRole('link', { name: 'create_vault', exact: true })).toHaveAttribute(
    'href',
    '/contracts/create-vault',
  );
  await page.goto('/api-reference/coverage', { waitUntil: 'networkidle' });
  await expect(page.getByRole('cell', { name: '/plans', exact: true }).first()).toBeVisible();
});

test('README badges serve the coverage numbers', async ({ request }) => {
  for (const name of ['contract-coverage', 'api-coverage']) {
    const response = await request.get(`/badges/${name}.json`);
    expect(await response.json()).toMatchObject({ schemaVersion: 1, message: expect.stringMatching(/^\d+ of \d+$/) });
  }
  expect((await request.get('/badges/nope.json')).status()).toBe(404);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the page does not scroll sideways', async ({ page }) => {
    for (const path of ['/', '/contracts/coverage', '/api-reference/coverage', '/contracts/sdk', '/contracts/pull-escrow', '/api-reference/webhooks']) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});
