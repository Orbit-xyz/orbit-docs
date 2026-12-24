import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Asset, Keypair, Networks } from '@stellar/stellar-sdk';
import { disburse, dryRun, server } from './disburse.ts';

const TOKEN = Asset.native().contractId(Networks.TESTNET);

async function fundedKeypair(): Promise<Keypair> {
  const keypair = Keypair.random();
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`https://friendbot.stellar.org?addr=${keypair.publicKey()}`);
      if (response.ok) return keypair;
      throw new Error(`Friendbot failed: HTTP ${response.status}`);
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
  }
}

const balance = async (keypair: Keypair) => (await server.getAccountEntry(keypair.publicKey())).balance;

test('a dry run sends nothing, and a payout reaches every recipient', { timeout: 120_000 }, async () => {
  const [treasury, a, b] = await Promise.all([fundedKeypair(), fundedKeypair(), fundedKeypair()]);
  const splits = [
    { recipient: a.publicKey(), amount: 425_000_000n },
    { recipient: b.publicKey(), amount: 1n },
  ];
  const before = await Promise.all([treasury, a, b].map(balance));

  await dryRun(treasury.publicKey(), TOKEN, splits);
  assert.deepEqual(await Promise.all([treasury, a, b].map(balance)), before);
  await assert.rejects(
    dryRun(treasury.publicKey(), TOKEN, [{ recipient: a.publicKey(), amount: 10n ** 15n }]),
    /does not hold enough/,
  );

  const { payout } = await disburse(treasury, TOKEN, splits);
  console.log(`https://stellar.expert/explorer/testnet/tx/${payout}`);
  const after = await Promise.all([a, b].map(balance));
  assert.equal(after[0] - before[1], 425_000_000n);
  assert.equal(after[1] - before[2], 1n);
});
