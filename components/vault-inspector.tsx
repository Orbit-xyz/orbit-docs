'use client';

import { useState } from 'react';
import {
  Address,
  Contract,
  TransactionBuilder,
  rpc,
  scValToNative,
} from '@stellar/stellar-sdk';
import {
  DecodedVault,
  STELLAR_TESTNET_CONTRACT_ID,
  STELLAR_TESTNET_PASSPHRASE,
  STELLAR_TESTNET_RPC_URL,
  USDC_DECIMALS,
  evaluateVaultBillingState,
  formatDuration,
  formatTokenUnits,
  isValidSorobanContractId,
  isValidStellarPublicKey,
} from '@/lib/orbit-utils';

const SAMPLE_USER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const SAMPLE_MERCHANT = 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';

function normalizeVaultResult(raw: unknown): DecodedVault | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!r.token || r.amount_per_interval === undefined || r.interval_seconds === undefined) {
    return null;
  }

  return {
    token: String(r.token),
    amount_per_interval: BigInt(String(r.amount_per_interval)),
    interval_seconds: Number(r.interval_seconds),
    last_pull_timestamp: Number(r.last_pull_timestamp ?? 0),
    grace_period_seconds:
      r.grace_period_seconds !== undefined ? Number(r.grace_period_seconds) : undefined,
    payment_status: r.payment_status !== undefined ? Number(r.payment_status) : undefined,
    initial_timestamp: r.initial_timestamp !== undefined ? Number(r.initial_timestamp) : undefined,
    pull_sequence: r.pull_sequence !== undefined ? BigInt(String(r.pull_sequence)) : undefined,
    is_paused: typeof r.is_paused === 'boolean' ? r.is_paused : undefined,
    trial_end_timestamp:
      r.trial_end_timestamp !== undefined ? Number(r.trial_end_timestamp) : undefined,
  };
}

/**
 * Interactive Soroban Testnet simulator for Orbit's read-only `get_vault` entrypoint.
 */
export function VaultInspector() {
  const [userAddress, setUserAddress] = useState('');
  const [merchantAddress, setMerchantAddress] = useState('');
  const [contractId, setContractId] = useState(STELLAR_TESTNET_CONTRACT_ID);
  const [rpcUrl, setRpcUrl] = useState(STELLAR_TESTNET_RPC_URL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vault, setVault] = useState<DecodedVault | null | undefined>(undefined);
  const [isSample, setIsSample] = useState(false);

  async function runInspection(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSample(false);

    if (!isValidStellarPublicKey(userAddress)) {
      setError('Subscriber address must be a valid Stellar public key (G...).');
      return;
    }
    if (!isValidStellarPublicKey(merchantAddress)) {
      setError('Merchant address must be a valid Stellar public key (G...).');
      return;
    }
    if (!isValidSorobanContractId(contractId)) {
      setError('Contract ID must be a valid Soroban contract address (C...).');
      return;
    }

    setLoading(true);
    setVault(undefined);
    try {
      const server = new rpc.Server(rpcUrl.trim());
      const account = await server.getAccount(userAddress.trim());
      const tx = new TransactionBuilder(account, {
        fee: '100000',
        networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
      })
        .addOperation(
          new Contract(contractId.trim()).call(
            'get_vault',
            new Address(userAddress.trim()).toScVal(),
            new Address(merchantAddress.trim()).toScVal(),
          ),
        )
        .setTimeout(30)
        .build();

      const sim = await server.simulateTransaction(tx);
      if (rpc.Api.isSimulationError(sim)) {
        throw new Error(sim.error);
      }

      const retval = sim.result?.retval;
      const decoded = retval ? scValToNative(retval) : null;
      setVault(normalizeVaultResult(decoded));
    } catch (err) {
      const message = (err as Error).message || 'Simulation failed';
      if (message.toLowerCase().includes('missingvalue') || message.includes('UnreachableCode')) {
        setError(
          `${message} (Note: if testing against the legacy testnet deployment, \`get_vault\` is marked preview until redeploy.)`,
        );
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  function loadSamplePreview() {
    setError(null);
    setIsSample(true);
    setUserAddress(SAMPLE_USER);
    setMerchantAddress(SAMPLE_MERCHANT);
    const now = Math.floor(Date.now() / 1000);
    setVault({
      token: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
      amount_per_interval: 290_000_000n,
      interval_seconds: 2_592_000,
      last_pull_timestamp: now - 1_296_000,
      grace_period_seconds: 259_200,
      payment_status: 0,
      is_paused: false,
      trial_end_timestamp: 0,
    });
  }

  const billing = vault ? evaluateVaultBillingState(vault) : null;
  const cliCommand = `stellar contract invoke --id ${contractId || '$ORBIT'} --source ${
    userAddress || '$SUBSCRIBER'
  } --network testnet -- get_vault --user ${userAddress || '$SUBSCRIBER'} --merchant ${
    merchantAddress || '$MERCHANT'
  }`;

  return (
    <div className="not-prose my-6 rounded-xl border bg-fd-card p-5 text-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h3 className="font-semibold text-fd-foreground">
            Soroban Testnet Vault Inspector
          </h3>
          <p className="text-xs text-fd-muted-foreground">
            Simulates <code className="text-xs">get_vault(user, merchant)</code> read-only against Soroban RPC without signing.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSamplePreview}
          className="rounded-md border px-2.5 py-1 text-xs font-medium text-fd-foreground hover:bg-fd-muted"
        >
          Load sample output
        </button>
      </div>

      <form onSubmit={runInspection} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="vi-user" className="mb-1 block text-xs font-medium text-fd-foreground">
              Subscriber Address (G...)
            </label>
            <input
              id="vi-user"
              type="text"
              value={userAddress}
              onChange={(e) => setUserAddress(e.target.value)}
              placeholder="G..."
              className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
            />
          </div>
          <div>
            <label htmlFor="vi-merchant" className="mb-1 block text-xs font-medium text-fd-foreground">
              Merchant Address (G...)
            </label>
            <input
              id="vi-merchant"
              type="text"
              value={merchantAddress}
              onChange={(e) => setMerchantAddress(e.target.value)}
              placeholder="G..."
              className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="vi-contract" className="mb-1 block text-xs font-medium text-fd-foreground">
              Orbit Contract ID (C...)
            </label>
            <input
              id="vi-contract"
              type="text"
              value={contractId}
              onChange={(e) => setContractId(e.target.value)}
              className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
            />
          </div>
          <div>
            <label htmlFor="vi-rpc" className="mb-1 block text-xs font-medium text-fd-foreground">
              Soroban RPC URL
            </label>
            <input
              id="vi-rpc"
              type="url"
              value={rpcUrl}
              onChange={(e) => setRpcUrl(e.target.value)}
              className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-fd-primary px-4 py-2 text-xs font-semibold text-fd-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Simulating...' : 'Inspect Vault on Testnet'}
          </button>
          <span className="text-xs text-fd-muted-foreground">
            Requires the subscriber address to exist on Stellar Testnet.
          </span>
        </div>
      </form>

      {error && (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-400">
          {error}
        </div>
      )}

      {vault === null && (
        <div className="mt-4 rounded-lg border bg-fd-background p-3 text-xs text-fd-muted-foreground">
          Contract returned <code className="text-fd-foreground">None</code> — no active vault exists for this <code className="text-fd-foreground">(user, merchant)</code> pair.
        </div>
      )}

      {vault && billing && (
        <div className="mt-4 space-y-3 rounded-lg border bg-fd-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-fd-muted-foreground">
              {isSample ? 'Sample VaultData Preview' : 'Simulated VaultData'}
            </span>
            <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-fd-foreground">
              {billing.statusLabel}
            </span>
          </div>

          <div className="grid gap-3 font-mono text-xs sm:grid-cols-2">
            <div>
              <div className="text-fd-muted-foreground">Amount per interval</div>
              <div className="font-semibold text-fd-foreground">
                {formatTokenUnits(vault.amount_per_interval, USDC_DECIMALS)} USDC ({vault.amount_per_interval.toString()})
              </div>
            </div>
            <div>
              <div className="text-fd-muted-foreground">Interval</div>
              <div className="font-semibold text-fd-foreground">
                {vault.interval_seconds.toLocaleString()}s ({formatDuration(vault.interval_seconds)})
              </div>
            </div>
            <div>
              <div className="text-fd-muted-foreground">Token SAC</div>
              <div className="truncate text-fd-foreground" title={vault.token}>
                {vault.token}
              </div>
            </div>
            <div>
              <div className="text-fd-muted-foreground">Next eligible pull</div>
              <div className="font-semibold text-fd-foreground">
                {billing.isDueNow
                  ? 'Eligible now'
                  : `In ${formatDuration(billing.secondsUntilNextPull)}`}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 rounded-lg border bg-fd-background p-3">
        <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-fd-muted-foreground">
          Equivalent Stellar CLI command
        </div>
        <pre tabIndex={0} className="overflow-x-auto font-mono text-xs text-fd-foreground">{cliCommand}</pre>
      </div>
    </div>
  );
}
