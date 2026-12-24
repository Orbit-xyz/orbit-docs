'use client';

import { useState } from 'react';
import { ToolCard, ToolError, ToolField, toolButton, toolInput, toolPanel } from '@/components/tool-card';
import { calculateTtlParams, formatTokenUnits, parseTokenUnits } from '@/lib/orbit-utils';

export function VaultCostEstimator() {
  const [amount, setAmount] = useState('29');
  const [days, setDays] = useState('30');
  const [fee, setFee] = useState<bigint | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const intervalSeconds = /^\d{1,5}$/.test(days) ? Number(days) * 86_400 : 0;
  const ttl = intervalSeconds > 0 ? calculateTtlParams(intervalSeconds) : null;

  async function estimate(e: React.FormEvent) {
    e.preventDefault();
    setFee(null);
    setError('');
    try {
      const raw = parseTokenUnits(amount);
      if (raw <= 0n) throw new Error('Amount must be greater than zero.');
      if (!ttl) throw new Error('Interval must be a whole number of days, at least 1.');
      setLoading(true);
      const { estimateCreateVaultFee } = await import('@/lib/vault-transactions');
      setFee(await estimateCreateVaultFee(raw, BigInt(intervalSeconds)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolCard
      title="Vault cost and lifetime"
      description="Simulates create_vault on testnet to get its fee, and works out how long the vault stays stored. Nothing is signed or sent."
    >
      <form onSubmit={estimate} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <ToolField id="vc-amount" label="Amount per interval (USDC)">
            <input id="vc-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={toolInput} />
          </ToolField>
          <ToolField id="vc-days" label="Interval (days)">
            <input id="vc-days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className={toolInput} />
          </ToolField>
        </div>
        <button type="submit" disabled={loading} className={toolButton}>
          {loading ? 'Simulating...' : 'Estimate fee'}
        </button>
      </form>

      <div aria-live="polite" className="space-y-3">
        {error && <ToolError>{error}</ToolError>}
        {fee !== null && (
          <div className={toolPanel}>
            <strong>{formatTokenUnits(fee, 7)} XLM</strong> resource fee ({fee.toLocaleString('en')} stroops), plus the
            inclusion fee of at least 100 stroops. Mainnet fees differ, so simulate there before you rely on a number.
          </div>
        )}
      </div>
      {ttl && (
        <div className={toolPanel}>
          Each time the vault is written, the contract on <code>main</code> extends it by{' '}
          <strong>{ttl.extendTo.toLocaleString('en')} ledgers</strong> (about {ttl.approxDays} days). A vault that is
          pulled every interval does not expire.
        </div>
      )}
    </ToolCard>
  );
}
