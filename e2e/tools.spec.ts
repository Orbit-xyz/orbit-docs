import { type Page, expect, test } from '@playwright/test';

test('the error decoder explains codes and ambiguous codes', async ({ page }) => {
  await page.goto('/contracts/errors', { waitUntil: 'networkidle' });
  const input = page.locator('#ed-input');
  await expect(async () => {
    await input.fill('HostError: Error(Contract, #306)');
    await expect(page.getByText('306 VaultExpired')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await input.fill('4');
  await expect(page.getByText('4 InvalidAuthorization')).toBeVisible();
  await expect(page.getByText('4 Unauthorized')).toBeVisible();
  await input.fill('Error(Contract, #999)');
  await expect(page.getByText(/No Orbit or token error uses code 999/)).toBeVisible();
});

test('the event decoder shows a sample and rejects a bad hash', async ({ page }) => {
  await page.goto('/contracts/events', { waitUntil: 'networkidle' });
  await expect(async () => {
    await page.getByRole('button', { name: 'Show a sample pull' }).click();
    await expect(page.getByText('Orbit contract', { exact: true })).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.locator('#ev-hash').fill('nope');
  await page.getByRole('button', { name: 'Decode events' }).click();
  await expect(page.getByText(/64 hexadecimal characters/)).toBeVisible();
});

test('the idempotency simulator replays, rejects and retries', async ({ page }) => {
  await page.goto('/api-reference/idempotency', { waitUntil: 'networkidle' });
  const send = page.getByRole('button', { name: 'Send request' });
  await expect(async () => {
    await send.click();
    await expect(page.getByText('The route ran.')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await send.click();
  await expect(page.getByText('Idempotent-Replayed: true').first()).toBeVisible();
  await page.locator('#id-amount').fill('5');
  await send.click();
  await expect(page.getByRole('listitem').filter({ hasText: 'already been used with a different request' })).toBeVisible();
  await expect(page.getByText('Plans created: 1')).toBeVisible();
});

test('the payment link builder updates the request and flags bad fields', async ({ page }) => {
  await page.goto('/api-reference/payment-links', { waitUntil: 'networkidle' });
  const request = page.locator('pre', { hasText: '-d ' }).filter({ hasText: 'collect_email' });
  await expect(async () => {
    await page.locator('#pl-title').fill('');
    await page.locator('#pl-title').fill("Ada's plan");
    await expect(page.getByRole('group', { name: 'Checkout preview' })).toContainText("Ada's plan", { timeout: 1_000 });
  }).toPass();
  await expect(request.filter({ hasText: "Ada'\\''s plan" })).toBeVisible();
  await page.locator('#pl-redirect_url').fill('http://example.com');
  await expect(page.getByText('Must be a full https:// address.')).toBeVisible();
});

test('the webhook verifier passes a signed sample and names the failing step', async ({ page }) => {
  await page.goto('/api-reference/webhooks', { waitUntil: 'networkidle' });
  const steps = page.getByRole('list', { name: 'Verification steps' });
  await expect(async () => {
    await page.getByRole('button', { name: 'Fill in a signed sample' }).click();
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(steps.getByText('Signature: Passed')).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.locator('#wv-payload').fill('{"changed":true}');
  await expect(steps.getByRole('listitem')).toHaveCount(0);
  await page.getByRole('button', { name: 'Verify', exact: true }).click();
  await expect(steps.getByText('Timestamp: Passed')).toBeVisible();
  await expect(steps.getByText('Signature: Failed')).toBeVisible();
});

test('the billing simulator shows grace, default and pause on a 390 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/subscriptions/billing-cycles', { waitUntil: 'networkidle' });
  const timeline = page.getByRole('list', { name: 'Billing timeline' });
  await expect(timeline.getByText('Paid', { exact: true })).toHaveCount(6);
  await expect(async () => {
    await page.locator('#bs-lateDays').fill('');
    await page.locator('#bs-lateDays').fill('2');
    await expect(timeline.getByText('Grace period', { exact: true })).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page.locator('#bs-lateDays').fill('3');
  await expect(timeline.getByText('Defaulted', { exact: true })).toBeVisible();
  await page.locator('#bs-lateDays').fill('0');
  await page.locator('#bs-pause').fill('2027-01-10');
  await page.locator('#bs-resume').fill('2027-02-20');
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Resumed' })).toContainText('2027-02-20');
  await expect(timeline.getByText('2027-03-22')).toBeVisible();
  await page.locator('#bs-resume').fill('2027-01-05');
  await expect(page.getByText('Must be after the pause date.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('the Merkle tool builds and downloads proofs, and reports bad rows', async ({ page }) => {
  await page.goto('/payroll/merkle-payroll', { waitUntil: 'networkidle' });
  await expect(async () => {
    await page.getByRole('button', { name: 'Build proofs' }).click();
    // The root that examples/merkle-payroll prints for the same list.
    await expect(page.getByText('bfeff598ae147c37249b858bcc2854c739e67cc2029217eb5a86b8546da8ac04')).toBeVisible({ timeout: 2_000 });
  }).toPass();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download proofs (JSON)' }).click();
  expect((await download).suggestedFilename()).toBe('merkle-payroll.json');
  await page.locator('#mp-csv').fill('recipient,amount_raw\nnope,1');
  await page.getByRole('button', { name: 'Build proofs' }).click();
  await expect(page.getByText('Line 2: "nope" is not a Stellar address')).toBeVisible();
});

/** Answers the messages that the Freighter extension would. */
async function mockFreighter(page: Page, networkPassphrase: string) {
  await page.addInitScript((passphrase) => {
    window.addEventListener('message', ({ data }) => {
      if (data?.source !== 'FREIGHTER_EXTERNAL_MSG_REQUEST') return;
      const answers: Record<string, object> = {
        REQUEST_CONNECTION_STATUS: { isConnected: true },
        REQUEST_ACCESS: { publicKey: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7' },
        REQUEST_NETWORK_DETAILS: { networkDetails: { network: 'X', networkUrl: '', networkPassphrase: passphrase } },
      };
      window.postMessage({ source: 'FREIGHTER_EXTERNAL_MSG_RESPONSE', messagedId: data.messageId, ...answers[data.type] });
    });
  }, networkPassphrase);
}

test.describe('create_vault demo', () => {
  const connect = (page: Page) =>
    expect(async () => {
      await page.getByRole('button', { name: 'Connect Freighter' }).click({ timeout: 1_000 });
      await expect(page.getByRole('button', { name: 'Connecting...' })).toBeVisible({ timeout: 500 });
    }).toPass();

  test('explains how to get Freighter when it is missing', async ({ page }) => {
    await page.goto('/contracts/create-vault', { waitUntil: 'networkidle' });
    await connect(page);
    await expect(page.getByText(/Freighter was not found/)).toBeVisible();
  });

  test('refuses a wallet on another network', async ({ page }) => {
    await mockFreighter(page, 'Public Global Stellar Network ; September 2015');
    await page.goto('/contracts/create-vault', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Connect Freighter' }).click();
    await expect(page.getByText(/Switch it to Testnet/)).toBeVisible();
  });

  test('checks the form before asking for a signature', async ({ page }) => {
    await mockFreighter(page, 'Test SDF Network ; September 2015');
    await page.goto('/contracts/create-vault', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Connect Freighter' }).click();
    await page.getByRole('button', { name: 'Create vault' }).click();
    await expect(page.getByText(/Merchant must be a valid/)).toBeVisible();
    await page.getByRole('button', { name: 'Use a random merchant' }).click();
    await expect(page.locator('#cv-merchant')).toHaveValue(/^G[A-Z2-7]{55}$/);
  });
});
