/**
 * Runs the samples shown on the contract pages against the real testnet
 * deployment, with throwaway accounts funded by Friendbot.
 */
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from '@stellar/stellar-sdk';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { batchDisburse } from './batch-disburse';
import { createVault } from './create-vault';
import { pullFunds } from './pull-funds';

const ORBIT = 'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG';
const TOKEN = Asset.native().contractId(Networks.TESTNET);
const server = new rpc.Server('https://soroban-testnet.stellar.org');

const { subscriber, merchant, treasury, recipient } = vi.hoisted(() => ({
  subscriber: { current: undefined as unknown as Keypair },
  merchant: { current: undefined as unknown as Keypair },
  treasury: { current: undefined as unknown as Keypair },
  recipient: { current: undefined as unknown as Keypair },
}));

// Stands in for the Freighter extension: signs with the subscriber's keypair.
vi.mock('@stellar/freighter-api', () => ({
  getAddress: async () => ({ address: subscriber.current.publicKey() }),
  signTransaction: async (xdr: string, { networkPassphrase }: { networkPassphrase: string }) => {
    const transaction = TransactionBuilder.fromXDR(xdr, networkPassphrase);
    transaction.sign(subscriber.current);
    return { signedTxXdr: transaction.toXDR() };
  },
}));

async function fundedKeypair(): Promise<Keypair> {
  const keypair = Keypair.random();
  await vi.waitFor(
    async () => {
      const response = await fetch(`https://friendbot.stellar.org?addr=${keypair.publicKey()}`);
      if (!response.ok) throw new Error(`Friendbot failed: HTTP ${response.status}`);
    },
    { timeout: 50_000, interval: 2_000 },
  );
  return keypair;
}

/** The token approval that the pages tell readers to make first. */
async function approve(owner: Keypair, amount: bigint) {
  const { sequence } = await server.getLatestLedger();
  const account = await server.getAccount(owner.publicKey());
  const transaction = await server.prepareTransaction(
    new TransactionBuilder(account, { fee: '100000', networkPassphrase: Networks.TESTNET })
      .addOperation(
        new Contract(TOKEN).call(
          'approve',
          new Address(owner.publicKey()).toScVal(),
          new Address(ORBIT).toScVal(),
          nativeToScVal(amount, { type: 'i128' }),
          nativeToScVal(sequence + 1_000, { type: 'u32' }),
        ),
      )
      .setTimeout(60)
      .build(),
  );
  transaction.sign(owner);
  const { hash } = await server.sendTransaction(transaction);
  expect((await server.pollTransaction(hash)).status).toBe('SUCCESS');
}

async function balance(address: string): Promise<bigint> {
  const entry = await server.getAccountEntry(address);
  return BigInt(entry.balance.toString());
}

beforeAll(async () => {
  [subscriber.current, merchant.current, treasury.current, recipient.current] = await Promise.all([
    fundedKeypair(),
    fundedKeypair(),
    fundedKeypair(),
    fundedKeypair(),
  ]);
  vi.stubEnv('KEEPER_SECRET', merchant.current.secret());
  vi.stubEnv('TREASURY_SECRET', treasury.current.secret());
}, 60_000);

describe.concurrent('contract page samples', () => {
  it('create_vault, then pull_funds moves one cycle to the merchant', async () => {
    const created = await createVault(merchant.current.publicKey(), TOKEN);
    expect(created.status).toBe('SUCCESS');

    await approve(subscriber.current, 290_000_000n);
    const before = await balance(subscriber.current.publicKey());
    const pulled = await pullFunds(subscriber.current.publicKey());
    expect(pulled.status).toBe('SUCCESS');
    // The merchant pays the network fee, so the subscriber loses exactly one cycle.
    expect(before - (await balance(subscriber.current.publicKey()))).toBe(290_000_000n);

    await expect(pullFunds(subscriber.current.publicKey())).rejects.toThrow();
  }, 90_000);

  it('batch_disburse pays every recipient', async () => {
    await approve(treasury.current, 150_000_000n);
    const other = await fundedKeypair();
    const recipients = [recipient.current.publicKey(), other.publicKey()] as const;
    const before = await Promise.all(recipients.map(balance));
    const result = await batchDisburse(TOKEN, ...recipients);
    expect(result.status).toBe('SUCCESS');
    const after = await Promise.all(recipients.map(balance));
    expect(after.map((value, i) => value - before[i])).toEqual([100_000_000n, 50_000_000n]);
  }, 90_000);
});
