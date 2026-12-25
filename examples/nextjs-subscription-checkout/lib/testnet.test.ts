import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Address, Contract, Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { NATIVE_TOKEN, ORBIT, createVault, server } from './subscribe.ts';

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

test('the checkout creates a vault that the merchant can pull from', { timeout: 120_000 }, async () => {
  const [customer, merchant] = await Promise.all([fundedKeypair(), fundedKeypair()]);
  const plan = {
    id: 'plan', name: 'Pro', usdc_amount: 290_000_000, interval_seconds: 2_592_000,
    merchants: { name: 'Shop', wallet_address: merchant.publicKey() },
  };
  const hash = await createVault(plan, NATIVE_TOKEN, customer.publicKey(), async (transactionXdr) => {
    const transaction = TransactionBuilder.fromXDR(transactionXdr, Networks.TESTNET);
    transaction.sign(customer);
    return transaction.toXDR();
  });
  console.log(`https://stellar.expert/explorer/testnet/tx/${hash}`);
  assert.match(hash, /^[0-9a-f]{64}$/);

  // prepareTransaction simulates the pull, and throws if the vault or the approval is wrong.
  const pull = new TransactionBuilder(await server.getAccount(merchant.publicKey()), { fee: '100000', networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(ORBIT).call('pull_funds', ...[customer, merchant].map((key) => new Address(key.publicKey()).toScVal())))
    .setTimeout(60)
    .build();
  await server.prepareTransaction(pull);
});
