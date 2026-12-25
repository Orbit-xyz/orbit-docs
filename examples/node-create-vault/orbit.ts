import { Address, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, type xdr } from '@stellar/stellar-sdk';

export const ORBIT = 'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG';
export const server = new rpc.Server('https://soroban-testnet.stellar.org');

const address = (value: string) => new Address(value).toScVal();
const i128 = (value: bigint) => nativeToScVal(value, { type: 'i128' });

/** Simulates, signs and sends one contract call. Returns the hash once the ledger confirms it. */
async function invoke(signer: Keypair, contract: string, method: string, args: xdr.ScVal[]): Promise<string> {
  const transaction = new TransactionBuilder(await server.getAccount(signer.publicKey()), {
    fee: '100000',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(60)
    .build();
  // Throws when the call would fail on-chain, before anything is signed.
  const prepared = await server.prepareTransaction(transaction);
  prepared.sign(signer);
  const { hash } = await server.sendTransaction(prepared);
  const result = await server.pollTransaction(hash, { attempts: 30 });
  if (result.status !== 'SUCCESS') throw new Error(`${method} was not confirmed: ${result.status}, ${hash}`);
  return hash;
}

/** Creates a throwaway account with test XLM. */
export async function fundedAccount(): Promise<Keypair> {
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

/** Lets Orbit move up to `amount` of the subscriber's tokens, for about `days` days. */
export async function approve(subscriber: Keypair, token: string, amount: bigint, days: number): Promise<string> {
  const { sequence } = await server.getLatestLedger();
  return invoke(subscriber, token, 'approve', [
    address(subscriber.publicKey()),
    address(ORBIT),
    i128(amount),
    // A ledger closes about every 5 seconds.
    nativeToScVal(sequence + days * 17_280, { type: 'u32' }),
  ]);
}

/** Records the billing terms. The subscriber signs, and no tokens move. */
export function createVault(
  subscriber: Keypair,
  merchant: string,
  token: string,
  amountPerInterval: bigint,
  intervalSeconds: bigint,
): Promise<string> {
  return invoke(subscriber, ORBIT, 'create_vault', [
    address(subscriber.publicKey()),
    address(merchant),
    address(token),
    i128(amountPerInterval),
    nativeToScVal(intervalSeconds, { type: 'u64' }),
  ]);
}

/** Collects one payment. Only the merchant can sign this. */
export function pullFunds(merchant: Keypair, subscriber: string): Promise<string> {
  return invoke(merchant, ORBIT, 'pull_funds', [address(subscriber), address(merchant.publicKey())]);
}
