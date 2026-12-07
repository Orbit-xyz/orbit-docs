import { StrKey } from '@stellar/stellar-sdk';

export const STELLAR_TESTNET_CONTRACT_ID =
  'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG';
export const STELLAR_TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org';
export const STELLAR_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';

export const USDC_DECIMALS = 7;
export const SECONDS_PER_LEDGER = 5;
export const TTL_MARGIN_LEDGERS = 120_960;
export const MIN_TTL_LEDGERS = 518_400;
export const TTL_THRESHOLD_LEDGERS = 120_960;

export const PAYMENT_STATUS = {
  ACTIVE: 0,
  GRACE_PERIOD: 1,
  DEFAULTED: 2,
} as const;

export interface TtlParams {
  intervalLedgers: number;
  threshold: number;
  extendTo: number;
  approxDays: number;
}

export interface DecodedVault {
  token: string;
  amount_per_interval: bigint;
  interval_seconds: number;
  last_pull_timestamp: number;
  grace_period_seconds?: number;
  payment_status?: number;
  initial_timestamp?: number;
  pull_sequence?: bigint;
  is_paused?: boolean;
  trial_end_timestamp?: number;
}

export interface VaultBillingStatus {
  statusLabel: 'Paused' | 'Defaulted' | 'In Trial' | 'Grace Period' | 'Due Now' | 'Scheduled';
  isDueNow: boolean;
  nextPullTimestamp: number;
  secondsUntilNextPull: number;
}

/**
 * Formats integer raw token units (e.g. 290000000) into a decimal string
 * using exact BigInt arithmetic to prevent floating-point rounding bugs.
 */
export function formatTokenUnits(
  rawUnits: string | number | bigint,
  decimals: number = USDC_DECIMALS,
): string {
  const value = typeof rawUnits === 'bigint' ? rawUnits : BigInt(String(rawUnits).trim());
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = (abs % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  const formatted = fraction ? `${whole}.${fraction}` : whole.toString();
  return negative ? `-${formatted}` : formatted;
}

/**
 * Parses a decimal token amount string (e.g. "29.5") into raw integer units.
 * Throws when the input has invalid syntax or more fractional digits than `decimals`.
 */
export function parseTokenUnits(amountInput: string, decimals: number = USDC_DECIMALS): bigint {
  const trimmed = amountInput.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error('Amount must be a non-negative number');
  }

  const [wholePart, fracPart = ''] = trimmed.split('.');
  if (fracPart.length > decimals) {
    throw new Error(`Amount supports at most ${decimals} decimal places`);
  }

  const paddedFrac = fracPart.padEnd(decimals, '0');
  return BigInt(wholePart) * 10n ** BigInt(decimals) + BigInt(paddedFrac || '0');
}

/**
 * Mirrors `calculate_ttl_params` in Orbit's Soroban contract (`contracts/soroban/src/lib.rs`).
 */
export function calculateTtlParams(intervalSeconds: number): TtlParams {
  if (!Number.isFinite(intervalSeconds) || intervalSeconds <= 0) {
    throw new Error('intervalSeconds must be a positive number');
  }

  const intervalLedgers = Math.floor(intervalSeconds / SECONDS_PER_LEDGER);
  const extendTo = Math.max(intervalLedgers + TTL_MARGIN_LEDGERS, MIN_TTL_LEDGERS);
  const threshold = Math.min(TTL_THRESHOLD_LEDGERS, Math.max(0, extendTo - 1));
  const approxDays = Math.round((extendTo * SECONDS_PER_LEDGER) / 86_400);

  return { intervalLedgers, threshold, extendTo, approxDays };
}

/**
 * Formats a duration in seconds into a concise human-readable string.
 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const mins = Math.floor((seconds % 3_600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(' ');
}

export function isValidStellarPublicKey(address: string): boolean {
  return StrKey.isValidEd25519PublicKey(address.trim());
}

export function isValidSorobanContractId(address: string): boolean {
  return StrKey.isValidContract(address.trim());
}

/**
 * Evaluates when the next pull is allowed and summarizes current billing status
 * based on Orbit's `pull_funds` ledger-time rules.
 */
export function evaluateVaultBillingState(
  vault: Pick<
    DecodedVault,
    'interval_seconds' | 'last_pull_timestamp' | 'is_paused' | 'payment_status' | 'trial_end_timestamp'
  >,
  nowUnixSeconds: number = Math.floor(Date.now() / 1000),
): VaultBillingStatus {
  const trialEnd = vault.trial_end_timestamp ?? 0;
  const baseEligible =
    vault.last_pull_timestamp === 0
      ? nowUnixSeconds
      : vault.last_pull_timestamp + vault.interval_seconds;
  const nextPullTimestamp = Math.max(baseEligible, trialEnd);
  const secondsUntilNextPull = Math.max(0, nextPullTimestamp - nowUnixSeconds);

  if (vault.is_paused) {
    return { statusLabel: 'Paused', isDueNow: false, nextPullTimestamp, secondsUntilNextPull };
  }
  if (vault.payment_status === PAYMENT_STATUS.DEFAULTED) {
    return { statusLabel: 'Defaulted', isDueNow: false, nextPullTimestamp, secondsUntilNextPull };
  }
  if (trialEnd > nowUnixSeconds) {
    return { statusLabel: 'In Trial', isDueNow: false, nextPullTimestamp, secondsUntilNextPull };
  }
  if (vault.payment_status === PAYMENT_STATUS.GRACE_PERIOD) {
    return {
      statusLabel: 'Grace Period',
      isDueNow: secondsUntilNextPull === 0,
      nextPullTimestamp,
      secondsUntilNextPull,
    };
  }
  if (secondsUntilNextPull === 0) {
    return { statusLabel: 'Due Now', isDueNow: true, nextPullTimestamp, secondsUntilNextPull: 0 };
  }
  return { statusLabel: 'Scheduled', isDueNow: false, nextPullTimestamp, secondsUntilNextPull };
}
