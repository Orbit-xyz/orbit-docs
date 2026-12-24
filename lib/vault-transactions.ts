import {
  Account,
  Address,
  Contract,
  Keypair,
  type Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from '@stellar/stellar-sdk';
import {
  STELLAR_TESTNET_CONTRACT_ID,
  STELLAR_TESTNET_PASSPHRASE,
  STELLAR_TESTNET_RPC_URL,
} from './orbit-utils.ts';

/** Contract ID of native XLM on testnet, used as a stand-in for USDC. */
export const TESTNET_NATIVE_TOKEN = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';

export interface VaultTerms {
  merchant: string;
  amount: bigint;
  intervalSeconds: bigint;
}

const server = () => new rpc.Server(STELLAR_TESTNET_RPC_URL);

function buildCreateVault(account: Account, { merchant, amount, intervalSeconds }: VaultTerms): Transaction {
  return new TransactionBuilder(account, { fee: '100000', networkPassphrase: STELLAR_TESTNET_PASSPHRASE })
    .addOperation(
      new Contract(STELLAR_TESTNET_CONTRACT_ID).call(
        'create_vault',
        new Address(account.accountId()).toScVal(),
        new Address(merchant).toScVal(),
        new Address(TESTNET_NATIVE_TOKEN).toScVal(),
        nativeToScVal(amount, { type: 'i128' }),
        nativeToScVal(intervalSeconds, { type: 'u64' }),
      ),
    )
    .setTimeout(120)
    .build();
}

/** Simulates `create_vault` with a random account and returns the resource fee in stroops. */
export async function estimateCreateVaultFee(amount: bigint, intervalSeconds: bigint): Promise<bigint> {
  const account = new Account(Keypair.random().publicKey(), '0');
  const merchant = Keypair.random().publicKey();
  const simulation = await server().simulateTransaction(
    buildCreateVault(account, { merchant, amount, intervalSeconds }),
  );
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
  return BigInt(simulation.minResourceFee);
}

/** Creates a vault on testnet, signed by a wallet. Returns the hash of the confirmed transaction. */
export async function createVaultWithWallet(
  subscriber: string,
  terms: VaultTerms,
  sign: (xdr: string) => Promise<string>,
): Promise<string> {
  const rpcServer = server();
  const account = await rpcServer.getAccount(subscriber);
  const prepared = await rpcServer.prepareTransaction(buildCreateVault(account, terms));
  const signed = TransactionBuilder.fromXDR(await sign(prepared.toXDR()), STELLAR_TESTNET_PASSPHRASE);
  const { hash, status } = await rpcServer.sendTransaction(signed);
  if (status === 'ERROR') throw new Error('The network rejected the transaction.');
  const result = await rpcServer.pollTransaction(hash, { attempts: 30 });
  if (result.status !== 'SUCCESS') throw new Error(`Transaction ${hash} was not confirmed (${result.status}).`);
  return hash;
}
