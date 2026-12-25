import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Asset, type Keypair, Networks } from '@stellar/stellar-sdk';
import { approve, createVault, fundedAccount, pullFunds, server } from './orbit.ts';

const TOKEN = Asset.native().contractId(Networks.TESTNET);
const balance = async (account: Keypair) => (await server.getAccountEntry(account.publicKey())).balance;

test('one pull moves exactly one payment, and a second is too early', { timeout: 120_000 }, async () => {
  const [subscriber, merchant] = await Promise.all([fundedAccount(), fundedAccount()]);
  await approve(subscriber, TOKEN, 870_000_000n, 100);
  await createVault(subscriber, merchant.publicKey(), TOKEN, 290_000_000n, 2_592_000n);

  // The merchant pays the network fee, so the subscriber loses exactly one payment.
  const before = await balance(subscriber);
  const hash = await pullFunds(merchant, subscriber.publicKey());
  console.log(`https://stellar.expert/explorer/testnet/tx/${hash}`);
  assert.equal(before - (await balance(subscriber)), 290_000_000n);
  await assert.rejects(pullFunds(merchant, subscriber.publicKey()));
});
