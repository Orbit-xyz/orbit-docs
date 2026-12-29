import { type Page, expect, test } from '@playwright/test';

const RPC = 'https://soroban-testnet.stellar.org/**';
const SUBSCRIBER = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';
const MERCHANT = 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';

// A real getLedgerEntries answer for SUBSCRIBER, recorded from testnet.
const ACCOUNT = {
  key: 'AAAAAAAAAAABlHJijueOuScU0i0DkJY8JNkn6gCZmUhuiR+sLaqcIQ==',
  xdr: 'AAAAAAAAAAABlHJijueOuScU0i0DkJY8JNkn6gCZmUhuiR+sLaqcIQAAABjn/nkYAAafZAAAAAIAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAADAAAAAABVdvEAAAAAau60jg==',
  lastModifiedLedgerSeq: 6393501,
  extXdr: 'AAAAAA==',
};
const TRANSACTION_DATA = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
// { token, amount_per_interval: 290000000, interval_seconds: 2592000, last_pull_timestamp: 0 }
const VAULT =
  'AAAAEQAAAAEAAAAEAAAADwAAABNhbW91bnRfcGVyX2ludGVydmFsAAAAAAoAAAAAAAAAAAAAAAARSQyAAAAADwAAABBpbnRlcnZhbF9zZWNvbmRzAAAABQAAAAAAJ40AAAAADwAAABNsYXN0X3B1bGxfdGltZXN0YW1wAAAAAAUAAAAAAAAAAAAAAA8AAAAFdG9rZW4AAAAAAAASAAAAAdeSi3LCcDzP6vfrn/TvTVBKVai5efybRQ6iyEK00c5h';
const VOID = 'AAAAAQ==';

/** Answers the inspector's RPC calls, so the test does not depend on testnet. */
async function mockRpc(page: Page, simulation: Record<string, unknown>) {
  await page.route(RPC, (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const { id, method } = route.request().postDataJSON();
    const result = method === 'getLedgerEntries' ? { entries: [ACCOUNT] } : simulation;
    return route.fulfill({ headers, json: { jsonrpc: '2.0', id, result: { latestLedger: 6419643, ...result } } });
  });
}

const returning = (xdr: string) => ({
  transactionData: TRANSACTION_DATA,
  minResourceFee: '100',
  events: [],
  results: [{ auth: [], xdr }],
});

async function inspect(page: Page, subscriber = SUBSCRIBER) {
  await page.goto('/contracts/get-vault', { waitUntil: 'networkidle' });
  // React clears anything typed before it takes over the inputs.
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('#vi-user') ?? {}).some((key) => key.startsWith('__reactProps')),
  );
  await page.locator('#vi-user').fill(subscriber);
  await page.locator('#vi-merchant').fill(MERCHANT);
  await page.getByRole('button', { name: 'Inspect Vault on Testnet' }).click();
}

test.describe('vault inspector', () => {
  test('decodes the vault the contract returns', async ({ page }) => {
    await mockRpc(page, returning(VAULT));
    await inspect(page);
    await expect(page.getByText('29 USDC (290000000)')).toBeVisible();
    await expect(page.getByText('2,592,000s (30d)')).toBeVisible();
    await expect(page.getByText('Eligible now')).toBeVisible();
  });

  test('says so when there is no vault', async ({ page }) => {
    await mockRpc(page, returning(VOID));
    await inspect(page);
    await expect(page.getByText(/no active vault exists/)).toBeVisible();
  });

  test('explains that get_vault is not on the current deployment', async ({ page }) => {
    await mockRpc(page, { error: 'HostError: Error(WasmVm, MissingValue)', events: [] });
    await inspect(page);
    await expect(page.getByText(/marked preview until redeploy/)).toBeVisible();
  });

  test('rejects a malformed address without calling the network', async ({ page }) => {
    let calls = 0;
    await page.route(RPC, (route) => {
      calls += 1;
      return route.abort();
    });
    await inspect(page, 'GNOTANADDRESS');
    await expect(page.getByText(/must be a valid Stellar public key/)).toBeVisible();
    expect(calls).toBe(0);
  });
});

test('the theme switch changes the theme and remembers it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/quickstart', { waitUntil: 'networkidle' });
  const html = page.locator('html');
  await expect(html).toHaveClass(/light/);
  // A click before hydration does nothing, so try again until the theme changes.
  await expect(async () => {
    await page.locator('[data-theme-toggle]:visible').first().click();
    await expect(html).toHaveClass(/dark/, { timeout: 1_000 });
  }).toPass();
  await page.reload();
  await expect(html).toHaveClass(/dark/);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the menu opens and navigates', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open Sidebar' }).click();
    const link = page.getByRole('link', { name: 'Quickstart', exact: true }).filter({ visible: true }).first();
    await link.click();
    await expect(page).toHaveURL(/\/quickstart$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Quickstart' })).toBeVisible();
  });
});
