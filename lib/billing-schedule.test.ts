import { describe, expect, it } from 'vitest';
import { DEFAULT_GRACE_SECONDS, type ScheduleInput, pullFunds, simulateSchedule } from './billing-schedule';

const DAY = 86_400;
const start = 1_800_000_000;
const base: ScheduleInput = {
  start,
  intervalSeconds: 30 * DAY,
  trialSeconds: 0,
  graceSeconds: DEFAULT_GRACE_SECONDS,
  pulls: 3,
};
/** `[days after creation, status]` pairs. */
const run = (input: Partial<ScheduleInput>) =>
  simulateSchedule({ ...base, ...input }).map(({ at, status }) => [Math.floor((at - start) / DAY), status]);

describe('simulateSchedule', () => {
  it('pulls at once, then every interval', () => {
    expect(run({})).toEqual([[0, 'Created'], [0, 'Paid'], [30, 'Paid'], [60, 'Paid']]);
  });

  it('waits for the trial, then counts from the first pull', () => {
    expect(run({ trialSeconds: 14 * DAY })).toEqual([[0, 'Created'], [14, 'Paid'], [44, 'Paid'], [74, 'Paid']]);
  });

  it('moves later pulls after a late one, which succeeds when nobody reported it', () => {
    expect(run({ latePull: 2, lateSeconds: 10 * DAY })).toEqual([[0, 'Created'], [0, 'Paid'], [40, 'Paid'], [70, 'Paid']]);
  });

  it('recovers inside the grace period and defaults at its end', () => {
    const late = { latePull: 2, reportMissed: true };
    expect(run({ ...late, lateSeconds: 2 * DAY })).toEqual([
      [0, 'Created'], [0, 'Paid'], [30, 'Grace period'], [32, 'Paid'], [62, 'Paid'],
    ]);
    expect(run({ ...late, lateSeconds: 3 * DAY - 1 }).at(-1)).toEqual([62, 'Paid']);
    expect(run({ ...late, lateSeconds: 3 * DAY })).toEqual([
      [0, 'Created'], [0, 'Paid'], [30, 'Grace period'], [33, 'Defaulted'],
    ]);
  });

  it('defaults at once when a failed first pull is reported', () => {
    expect(run({ latePull: 1, lateSeconds: DAY, reportMissed: true })).toEqual([[0, 'Created'], [0, 'Defaulted']]);
  });

  it('rejects pulls while paused, and restarts the interval on resume', () => {
    // The example on the pause_vault page: pulled, paused after 9 days, resumed after 50.
    expect(run({ pauseAt: start + 9 * DAY, resumeAt: start + 50 * DAY })).toEqual([
      [0, 'Created'], [0, 'Paid'], [9, 'Paused'], [30, 'Pull rejected'], [50, 'Resumed'], [80, 'Paid'], [110, 'Paid'],
    ]);
  });

  it('pushes the next pull back even when the pause ends before it was due', () => {
    expect(run({ pauseAt: start + 5 * DAY, resumeAt: start + 10 * DAY, pulls: 2 })).toEqual([
      [0, 'Created'], [0, 'Paid'], [5, 'Paused'], [10, 'Resumed'], [40, 'Paid'],
    ]);
  });

  it('stops when the vault is never resumed', () => {
    expect(run({ pauseAt: start + 5 * DAY })).toEqual([[0, 'Created'], [0, 'Paid'], [5, 'Paused'], [30, 'Pull rejected']]);
  });

  it('still blocks pulls during a trial after a pause and resume', () => {
    expect(run({ trialSeconds: 60 * DAY, pauseAt: start + 5 * DAY, resumeAt: start + 10 * DAY, pulls: 1 }).at(-1)).toEqual([60, 'Paid']);
  });
});

describe('pullFunds', () => {
  it('gives the contract errors for early and trial pulls', () => {
    const vault = {
      interval_seconds: 100, last_pull_timestamp: 1_000, grace_period_seconds: 10,
      payment_status: 0, is_paused: false, trial_end_timestamp: 0,
    };
    expect(pullFunds({ ...vault }, 1_099)).toBe('Too early to pull funds');
    expect(pullFunds({ ...vault }, 1_100)).toBeNull();
    expect(pullFunds({ ...vault, trial_end_timestamp: 2_000 }, 1_999)).toMatch(/free trial/);
    expect(pullFunds({ ...vault, payment_status: 2 }, 5_000)).toBe('Vault is defaulted');
  });
});
