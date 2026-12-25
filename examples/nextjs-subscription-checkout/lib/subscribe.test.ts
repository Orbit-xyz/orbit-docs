import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { Account, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { getPlan, proveWallet, recordSubscription } from './subscribe.ts';

const wallet = Keypair.random();
const PLAN_ID = '7c1e2d4a-0f6b-4a8e-9d51-3b2c9a1f6e20';

/** The transaction that Orbit's wallet-proof.js builds, with a sequence number of our choice. */
const challenge = (previousSequence: string) =>
  new TransactionBuilder(new Account(wallet.publicKey(), previousSequence), { fee: '100', networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.manageData({ name: `orbit subscribe ${PLAN_ID}`, value: 'nonce' }))
    .setTimeout(900)
    .build()
    .toXDR();

const sign = async (transactionXdr: string) => {
  const transaction = TransactionBuilder.fromXDR(transactionXdr, Networks.TESTNET);
  transaction.sign(wallet);
  return transaction.toXDR();
};

function mockApi(t: TestContext, status: number, body: unknown) {
  return t.mock.method(globalThis, 'fetch', async () => Response.json(body, { status }));
}

test('signs a challenge that can never be submitted', async (t) => {
  const api = mockApi(t, 201, { challenge_id: 'c1', transaction: challenge('-1') });
  const proof = await proveWallet('http://orbit', PLAN_ID, wallet.publicKey(), sign);
  assert.equal(api.mock.calls[0].arguments[0], 'http://orbit/subscriptions/challenge');
  assert.equal(proof.challenge_id, 'c1');
  assert.equal(TransactionBuilder.fromXDR(proof.signed_transaction, Networks.TESTNET).signatures.length, 1);
});

test('refuses to sign a challenge that could be submitted', async (t) => {
  mockApi(t, 201, { challenge_id: 'c1', transaction: challenge('41') });
  await assert.rejects(proveWallet('http://orbit', PLAN_ID, wallet.publicKey(), () => assert.fail('signed')), /not safe to sign/);
});

test('sends the vault hash and proof, and passes on errors with their status', async (t) => {
  const request = { planId: PLAN_ID, wallet: wallet.publicKey(), vaultTxHash: 'ab'.repeat(32), idempotencyKey: 'key-1' };
  const proof = { challenge_id: 'c1', signed_transaction: 'AAAA' };
  const api = mockApi(t, 202, { subscription: { id: 's1', status: 'pending_vault' } });
  assert.deepEqual(await recordSubscription('http://orbit', request, proof), { id: 's1', status: 'pending_vault' });
  const init = (api.mock.calls[0].arguments as unknown as [string, RequestInit])[1];
  assert.equal((init.headers as Record<string, string>)['Idempotency-Key'], 'key-1');
  assert.deepEqual(JSON.parse(init.body as string), {
    plan_id: PLAN_ID,
    customer_wallet_address: wallet.publicKey(),
    vault_tx_hash: 'ab'.repeat(32),
    wallet_proof: proof,
  });

  t.mock.restoreAll();
  mockApi(t, 401, { error: 'A valid wallet signature is required to subscribe' });
  await assert.rejects(recordSubscription('http://orbit', request, proof), { status: 401, message: /valid wallet signature/ });
});

test('loads a plan', async (t) => {
  mockApi(t, 200, { plan: { id: PLAN_ID } });
  assert.deepEqual(await getPlan('http://orbit', PLAN_ID), { id: PLAN_ID });
});
