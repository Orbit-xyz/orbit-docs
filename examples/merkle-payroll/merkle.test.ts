import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildMerklePayroll, parsePayments, verifyClaim } from './merkle.ts';

test('matches the root and proofs made by the Orbit contract code', async () => {
  const { root, claims } = await buildMerklePayroll([
    { recipient: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5', amount: 425_000_000n },
    { recipient: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7', amount: 1n },
    { recipient: 'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG', amount: 2n ** 127n - 1n },
  ]);
  assert.equal(root, 'b683c8b9c9292062601628dcf3ae31f752ff2b2cab1d48cb1e56af25f5c96d74');
  assert.deepEqual(claims[2].proof, ['6c18cddd6b6dd15ed37c6ff40b5d2e291b8f265f62c98de566eef0f9bd23b0d6']);
});

test('every proof for the sample file verifies, and a changed amount does not', async () => {
  const { root, claims } = await buildMerklePayroll(parsePayments(readFileSync('payroll.csv', 'utf8')));
  for (const claim of claims) {
    assert.equal(await verifyClaim(root, claim), true);
    assert.equal(await verifyClaim(root, { ...claim, amount: `${claim.amount}0` }), false);
  }
});
