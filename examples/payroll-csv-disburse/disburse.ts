import {
  Address,
  Contract,
  type Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import { type Split, total } from './csv.ts';

export const ORBIT = 'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG';
export const server = new rpc.Server('https://soroban-testnet.stellar.org');

/** About one day. The approval only has to last until the payout. */
const APPROVAL_LEDGERS = 17_280;

const address = (value: string) => new Address(value).toScVal();
const i128 = (value: bigint) => nativeToScVal(value, { type: 'i128' });

async function prepare(source: string, contract: string, method: string, args: xdr.ScVal[]) {
  const transaction = new TransactionBuilder(await server.getAccount(source), {
    fee: '100000',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(60)
    .build();
  // Simulates the call. Throws when it would fail on-chain.
  return server.prepareTransaction(transaction);
}

async function submit(signer: Keypair, contract: string, method: string, args: xdr.ScVal[]): Promise<string> {
  const transaction = await prepare(signer.publicKey(), contract, method, args);
  transaction.sign(signer);
  const { hash } = await server.sendTransaction(transaction);
  const result = await server.pollTransaction(hash, { attempts: 30 });
  if (result.status !== 'SUCCESS') throw new Error(`${method} was not confirmed: ${result.status}, ${hash}`);
  return hash;
}

async function readBalance(source: string, token: string): Promise<bigint> {
  const transaction = new TransactionBuilder(await server.getAccount(source), {
    fee: '100',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(new Contract(token).call('balance', address(source)))
    .setTimeout(60)
    .build();
  const simulation = await server.simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
  return scValToNative(simulation.result!.retval) as bigint;
}

/** Checks that the treasury can pay, without signing or sending anything. */
export async function dryRun(treasury: string, token: string, splits: Split[]) {
  const [balance, { sequence }] = await Promise.all([readBalance(treasury, token), server.getLatestLedger()]);
  if (balance < total(splits)) throw new Error('The treasury does not hold enough of the token.');
  await prepare(treasury, token, 'approve', approveArgs(treasury, splits, sequence));
}

function approveArgs(treasury: string, splits: Split[], ledger: number): xdr.ScVal[] {
  return [
    address(treasury),
    address(ORBIT),
    i128(total(splits)),
    nativeToScVal(ledger + APPROVAL_LEDGERS, { type: 'u32' }),
  ];
}

/** Approves the exact total, then pays everyone in one transaction. */
export async function disburse(treasury: Keypair, token: string, splits: Split[]) {
  const { sequence } = await server.getLatestLedger();
  const approval = await submit(treasury, token, 'approve', approveArgs(treasury.publicKey(), splits, sequence));
  const payout = await submit(treasury, ORBIT, 'batch_disburse', [
    address(treasury.publicKey()),
    address(token),
    xdr.ScVal.scvVec(
      splits.map(({ recipient, amount }) =>
        // Soroban needs struct keys in alphabetical order.
        xdr.ScVal.scvMap([
          new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('amount'), val: i128(amount) }),
          new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('recipient'), val: address(recipient) }),
        ]),
      ),
    ),
  ]);
  return { approval, payout };
}
