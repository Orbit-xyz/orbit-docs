import { Address, Asset, Contract, Networks, TransactionBuilder, nativeToScVal, rpc, type xdr } from '@stellar/stellar-sdk';

export const ORBIT = 'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG';
export const NATIVE_TOKEN = Asset.native().contractId(Networks.TESTNET);
export const server = new rpc.Server('https://soroban-testnet.stellar.org');

/** How many payments the approval covers before the customer has to approve again. */
const APPROVED_CYCLES = 12n;
/** Testnet refuses approvals longer than about 180 days. */
const MAX_APPROVAL_LEDGERS = 3_000_000;
const SECONDS_PER_LEDGER = 5;

export interface Plan {
  id: string;
  name: string;
  usdc_amount: number;
  interval_seconds: number;
  merchants: { name: string; wallet_address: string };
}

/** Signs a transaction with the customer's wallet, and returns the signed XDR. */
export type Sign = (transactionXdr: string) => Promise<string>;

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(body.error ?? `Orbit answered HTTP ${response.status}`), { status: response.status });
  }
  return body as T;
}

const post = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

export async function getPlan(apiUrl: string, planId: string): Promise<Plan> {
  return (await call<{ plan: Plan }>(`${apiUrl}/plans/${planId}`, { cache: 'no-store' })).plan;
}

/**
 * Proves that the customer controls the wallet. Orbit also refuses here when the wallet
 * is already subscribed, so run this before the customer signs anything on-chain.
 */
export async function proveWallet(apiUrl: string, planId: string, wallet: string, sign: Sign) {
  const challenge = await call<{ challenge_id: string; transaction: string }>(
    `${apiUrl}/subscriptions/challenge`,
    post({ plan_id: planId, customer_wallet_address: wallet }),
  );
  // Sequence 0 can never be submitted. Refuse to sign anything that could move funds.
  const transaction = TransactionBuilder.fromXDR(challenge.transaction, Networks.TESTNET);
  if (!('sequence' in transaction) || transaction.sequence !== '0') {
    throw new Error('The wallet challenge is not safe to sign.');
  }
  return { challenge_id: challenge.challenge_id, signed_transaction: await sign(challenge.transaction) };
}

async function invoke(source: string, contract: string, method: string, args: xdr.ScVal[], sign: Sign): Promise<string> {
  const transaction = new TransactionBuilder(await server.getAccount(source), {
    fee: '100000',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(120)
    .build();
  // Simulates first, so a call that would fail is never shown to the customer.
  const prepared = await server.prepareTransaction(transaction);
  const signed = TransactionBuilder.fromXDR(await sign(prepared.toXDR()), Networks.TESTNET);
  const { hash } = await server.sendTransaction(signed);
  const result = await server.pollTransaction(hash, { attempts: 30 });
  if (result.status !== 'SUCCESS') throw new Error(`${method} was not confirmed: ${result.status}, ${hash}`);
  return hash;
}

/** Runs the two on-chain steps, `approve` and `create_vault`. Returns the vault transaction's hash. */
export async function createVault(plan: Plan, token: string, wallet: string, sign: Sign): Promise<string> {
  const customer = new Address(wallet).toScVal();
  const amount = BigInt(plan.usdc_amount);
  const { sequence } = await server.getLatestLedger();
  const ledgers = Math.ceil((plan.interval_seconds * Number(APPROVED_CYCLES)) / SECONDS_PER_LEDGER);

  await invoke(wallet, token, 'approve', [
    customer,
    new Address(ORBIT).toScVal(),
    nativeToScVal(amount * APPROVED_CYCLES, { type: 'i128' }),
    nativeToScVal(sequence + Math.min(ledgers, MAX_APPROVAL_LEDGERS), { type: 'u32' }),
  ], sign);

  return invoke(wallet, ORBIT, 'create_vault', [
    customer,
    new Address(plan.merchants.wallet_address).toScVal(),
    new Address(token).toScVal(),
    nativeToScVal(amount, { type: 'i128' }),
    nativeToScVal(BigInt(plan.interval_seconds), { type: 'u64' }),
  ], sign);
}

export interface Subscription {
  id: string;
  status: string;
}

/**
 * Records the subscription. Orbit checks the vault on the ledger: `active` when it could
 * confirm it, `pending_vault` while it could not. Safe to call again with the same key.
 */
export async function recordSubscription(
  apiUrl: string,
  request: { planId: string; wallet: string; vaultTxHash: string; idempotencyKey: string },
  proof: Awaited<ReturnType<typeof proveWallet>>,
): Promise<Subscription> {
  const body = {
    plan_id: request.planId,
    customer_wallet_address: request.wallet,
    vault_tx_hash: request.vaultTxHash,
    wallet_proof: proof,
  };
  const { subscription } = await call<{ subscription: Subscription }>(
    `${apiUrl}/subscriptions`,
    post(body, { 'Idempotency-Key': request.idempotencyKey }),
  );
  return subscription;
}
