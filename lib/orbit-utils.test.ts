import { describe, expect, it } from 'vitest';
import {
  MIN_TTL_LEDGERS,
  PAYMENT_STATUS,
  STELLAR_TESTNET_CONTRACT_ID,
  TTL_THRESHOLD_LEDGERS,
  calculateTtlParams,
  evaluateVaultBillingState,
  formatDuration,
  formatTokenUnits,
  isValidSorobanContractId,
  isValidStellarPublicKey,
  parseTokenUnits,
} from './orbit-utils';

const USER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

describe('formatTokenUnits', () => {
  it('formats whole and fractional USDC amounts', () => {
    expect(formatTokenUnits(290_000_000)).toBe('29');
    expect(formatTokenUnits('295000000')).toBe('29.5');
    expect(formatTokenUnits(1n)).toBe('0.0000001');
    expect(formatTokenUnits(0)).toBe('0');
  });

  it('keeps precision beyond Number.MAX_SAFE_INTEGER', () => {
    expect(formatTokenUnits(123_456_789_012_345_678_901n)).toBe('12345678901234.5678901');
  });

  it('handles negative values and custom decimals', () => {
    expect(formatTokenUnits(-15_000_000n)).toBe('-1.5');
    expect(formatTokenUnits(1_500_000, 6)).toBe('1.5');
  });
});

describe('parseTokenUnits', () => {
  it('converts decimal amounts to raw units', () => {
    expect(parseTokenUnits('29')).toBe(290_000_000n);
    expect(parseTokenUnits(' 29.5 ')).toBe(295_000_000n);
    expect(parseTokenUnits('0.0000001')).toBe(1n);
  });

  it('round-trips with formatTokenUnits', () => {
    for (const amount of ['0', '1', '29.99', '1234.5678901']) {
      expect(formatTokenUnits(parseTokenUnits(amount))).toBe(amount);
    }
  });

  it('rejects invalid syntax and negative values', () => {
    for (const bad of ['', 'abc', '-1', '1.', '.5', '1e5', '1,000']) {
      expect(() => parseTokenUnits(bad)).toThrow('non-negative number');
    }
  });

  it('rejects more fractional digits than the token supports', () => {
    expect(() => parseTokenUnits('0.00000001')).toThrow('at most 7 decimal places');
  });
});

describe('calculateTtlParams', () => {
  // Expected values follow `calculate_ttl_params` in contracts/soroban/src/lib.rs.
  it('uses interval plus margin for long intervals', () => {
    expect(calculateTtlParams(2_592_000)).toEqual({
      intervalLedgers: 518_400,
      threshold: TTL_THRESHOLD_LEDGERS,
      extendTo: 639_360,
      approxDays: 37,
    });
  });

  it('applies the minimum TTL for short intervals', () => {
    expect(calculateTtlParams(86_400)).toEqual({
      intervalLedgers: 17_280,
      threshold: TTL_THRESHOLD_LEDGERS,
      extendTo: MIN_TTL_LEDGERS,
      approxDays: 30,
    });
  });

  it('floors partial ledgers like the contract does', () => {
    expect(calculateTtlParams(7).intervalLedgers).toBe(1);
  });

  it('rejects zero, negative and non-finite intervals', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculateTtlParams(bad)).toThrow('positive number');
    }
  });
});

describe('formatDuration', () => {
  it('formats common billing intervals', () => {
    expect(formatDuration(2_592_000)).toBe('30d');
    expect(formatDuration(90_061)).toBe('1d 1h 1m 1s');
    expect(formatDuration(45)).toBe('45s');
  });

  it('returns 0s for zero, negative and non-finite input', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(-5)).toBe('0s');
    expect(formatDuration(Number.NaN)).toBe('0s');
  });
});

describe('address validation', () => {
  it('accepts valid account and contract addresses, trimming whitespace', () => {
    expect(isValidStellarPublicKey(` ${USER} `)).toBe(true);
    expect(isValidSorobanContractId(STELLAR_TESTNET_CONTRACT_ID)).toBe(true);
  });

  it('does not mix up account and contract addresses', () => {
    expect(isValidStellarPublicKey(STELLAR_TESTNET_CONTRACT_ID)).toBe(false);
    expect(isValidSorobanContractId(USER)).toBe(false);
  });

  it('rejects malformed addresses', () => {
    expect(isValidStellarPublicKey('')).toBe(false);
    expect(isValidStellarPublicKey(`${USER.slice(0, -1)}A`)).toBe(false);
    expect(isValidSorobanContractId('C123')).toBe(false);
  });
});

describe('evaluateVaultBillingState', () => {
  const NOW = 1_700_000_000;
  const MONTH = 2_592_000;
  const base = { interval_seconds: MONTH, last_pull_timestamp: NOW - 1_000 };

  it('is due immediately when the vault has never been pulled', () => {
    expect(evaluateVaultBillingState({ ...base, last_pull_timestamp: 0 }, NOW)).toEqual({
      statusLabel: 'Due Now',
      isDueNow: true,
      nextPullTimestamp: NOW,
      secondsUntilNextPull: 0,
    });
  });

  it('is scheduled while the interval has not elapsed', () => {
    const state = evaluateVaultBillingState(base, NOW);
    expect(state.statusLabel).toBe('Scheduled');
    expect(state.isDueNow).toBe(false);
    expect(state.nextPullTimestamp).toBe(NOW - 1_000 + MONTH);
    expect(state.secondsUntilNextPull).toBe(MONTH - 1_000);
  });

  it('is due exactly when the interval elapses', () => {
    const state = evaluateVaultBillingState({ ...base, last_pull_timestamp: NOW - MONTH }, NOW);
    expect(state.statusLabel).toBe('Due Now');
    expect(state.isDueNow).toBe(true);
  });

  it('waits for the trial to end before the next pull', () => {
    const trialEnd = NOW + 86_400;
    const state = evaluateVaultBillingState(
      { ...base, last_pull_timestamp: 0, trial_end_timestamp: trialEnd },
      NOW,
    );
    expect(state.statusLabel).toBe('In Trial');
    expect(state.nextPullTimestamp).toBe(trialEnd);
    expect(state.secondsUntilNextPull).toBe(86_400);
  });

  it('gives paused and defaulted precedence and never marks them due', () => {
    const overdue = { ...base, last_pull_timestamp: NOW - 2 * MONTH };
    expect(evaluateVaultBillingState({ ...overdue, is_paused: true }, NOW)).toMatchObject({
      statusLabel: 'Paused',
      isDueNow: false,
    });
    expect(
      evaluateVaultBillingState({ ...overdue, payment_status: PAYMENT_STATUS.DEFAULTED }, NOW),
    ).toMatchObject({ statusLabel: 'Defaulted', isDueNow: false });
  });

  it('reports grace period, due only once the interval has elapsed', () => {
    const grace = { ...base, payment_status: PAYMENT_STATUS.GRACE_PERIOD };
    expect(evaluateVaultBillingState(grace, NOW)).toMatchObject({
      statusLabel: 'Grace Period',
      isDueNow: false,
    });
    expect(
      evaluateVaultBillingState({ ...grace, last_pull_timestamp: NOW - MONTH }, NOW),
    ).toMatchObject({ statusLabel: 'Grace Period', isDueNow: true });
  });
});

describe('edge cases', () => {
  it('formats and parses the largest i128 without losing precision', () => {
    const max = 2n ** 127n - 1n;
    expect(formatTokenUnits(max)).toBe('17014118346046923173168730371588.4105727');
    expect(parseTokenUnits(formatTokenUnits(max))).toBe(max);
  });

  it('handles the smallest unit and tokens without decimals', () => {
    expect(formatTokenUnits(-1n)).toBe('-0.0000001');
    expect(parseTokenUnits('42', 0)).toBe(42n);
    expect(() => parseTokenUnits('42.1', 0)).toThrow('at most 0 decimal places');
  });

  it('switches from the TTL floor to the interval at the exact boundary', () => {
    const boundary = (518_400 - 120_960) * 5;
    expect(calculateTtlParams(boundary).extendTo).toBe(518_400);
    expect(calculateTtlParams(boundary + 5).extendTo).toBe(518_401);
  });

  it('becomes due at the exact second, not one before', () => {
    const vault = { interval_seconds: 100, last_pull_timestamp: 1_000 };
    expect(evaluateVaultBillingState(vault, 1_099)).toMatchObject({ isDueNow: false, secondsUntilNextPull: 1 });
    expect(evaluateVaultBillingState(vault, 1_100)).toMatchObject({ isDueNow: true, secondsUntilNextPull: 0 });
  });
});
