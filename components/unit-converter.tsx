'use client';

import { useState } from 'react';
import {
  USDC_DECIMALS,
  calculateTtlParams,
  formatDuration,
  formatTokenUnits,
  parseTokenUnits,
} from '@/lib/orbit-utils';

const AMOUNT_PRESETS = ['1', '10', '29', '99'];
const INTERVAL_PRESETS = [
  { label: 'Daily', seconds: 86_400 },
  { label: 'Weekly', seconds: 604_800 },
  { label: '30 Days', seconds: 2_592_000 },
  { label: 'Yearly', seconds: 31_536_000 },
];

/**
 * Interactive converter for Orbit's 7-decimal raw token units and Soroban TTL thresholds.
 */
export function UnitConverter() {
  const [humanAmount, setHumanAmount] = useState('29');
  const [rawAmount, setRawAmount] = useState('290000000');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [intervalSeconds, setIntervalSeconds] = useState('2592000');

  function handleHumanChange(value: string) {
    setHumanAmount(value);
    if (!value.trim()) {
      setRawAmount('');
      setAmountError(null);
      return;
    }
    try {
      const raw = parseTokenUnits(value, USDC_DECIMALS);
      setRawAmount(raw.toString());
      setAmountError(null);
    } catch (err) {
      setAmountError((err as Error).message);
    }
  }

  function handleRawChange(value: string) {
    setRawAmount(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setHumanAmount('');
      setAmountError(null);
      return;
    }
    if (!/^\d+$/.test(trimmed)) {
      setAmountError('Raw units must be a non-negative integer');
      return;
    }
    setHumanAmount(formatTokenUnits(BigInt(trimmed), USDC_DECIMALS));
    setAmountError(null);
  }

  const parsedInterval = Number(intervalSeconds);
  const ttl =
    Number.isFinite(parsedInterval) && parsedInterval > 0
      ? calculateTtlParams(parsedInterval)
      : null;

  return (
    <div className="not-prose my-6 rounded-xl border bg-fd-card p-5 text-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h3 className="font-semibold text-fd-foreground">
            Token Precision &amp; TTL Calculator
          </h3>
          <p className="text-xs text-fd-muted-foreground">
            USDC uses {USDC_DECIMALS} decimals on Stellar; contract TTL uses ~5s per ledger.
          </p>
        </div>
        <span className="rounded bg-fd-muted px-2 py-0.5 font-mono text-xs text-fd-muted-foreground">
          1 USDC = 10,000,000 raw units
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="orbit-usdc-input" className="font-medium text-fd-foreground">
              USDC Amount
            </label>
            <div className="flex gap-1">
              {AMOUNT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleHumanChange(preset)}
                  className="rounded border px-2 py-0.5 font-mono text-xs text-fd-muted-foreground hover:bg-fd-muted hover:text-fd-foreground"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <input
            id="orbit-usdc-input"
            type="text"
            inputMode="decimal"
            value={humanAmount}
            onChange={(e) => handleHumanChange(e.target.value)}
            placeholder="29.00"
            className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-sm text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
          />

          <div>
            <label htmlFor="orbit-raw-input" className="mb-1 block font-medium text-fd-foreground">
              Raw Contract Units (<code className="text-xs">i128</code>)
            </label>
            <input
              id="orbit-raw-input"
              type="text"
              inputMode="numeric"
              value={rawAmount}
              onChange={(e) => handleRawChange(e.target.value)}
              placeholder="290000000"
              className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-sm text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
            />
          </div>

          {amountError && <p className="text-xs text-red-700 dark:text-red-400">{amountError}</p>}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="orbit-interval-input" className="font-medium text-fd-foreground">
              Billing Interval (seconds)
            </label>
            <div className="flex flex-wrap gap-1">
              {INTERVAL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setIntervalSeconds(String(preset.seconds))}
                  className="rounded border px-2 py-0.5 text-xs text-fd-muted-foreground hover:bg-fd-muted hover:text-fd-foreground"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <input
            id="orbit-interval-input"
            type="number"
            min={1}
            value={intervalSeconds}
            onChange={(e) => setIntervalSeconds(e.target.value)}
            className="w-full rounded-lg border bg-fd-background px-3 py-2 font-mono text-sm text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
          />

          {ttl ? (
            <div className="grid grid-cols-2 gap-2 rounded-lg border bg-fd-background p-3 font-mono text-xs">
              <div>
                <div className="text-fd-muted-foreground">Human duration</div>
                <div className="font-semibold text-fd-foreground">
                  {formatDuration(parsedInterval)}
                </div>
              </div>
              <div>
                <div className="text-fd-muted-foreground">interval_ledgers</div>
                <div className="font-semibold text-fd-foreground">
                  {ttl.intervalLedgers.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-fd-muted-foreground">extend_to</div>
                <div className="font-semibold text-fd-foreground">
                  {ttl.extendTo.toLocaleString()} (~{ttl.approxDays}d)
                </div>
              </div>
              <div>
                <div className="text-fd-muted-foreground">threshold</div>
                <div className="font-semibold text-fd-foreground">
                  {ttl.threshold.toLocaleString()}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-red-700 dark:text-red-400">Enter a positive integer number of seconds.</p>
          )}
        </div>
      </div>
    </div>
  );
}
