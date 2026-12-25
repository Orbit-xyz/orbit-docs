import { type DecodedVault, PAYMENT_STATUS, evaluateVaultBillingState } from './orbit-utils';

/** `DEFAULT_GRACE_PERIOD_SECONDS` in the contract, used by every entrypoint that takes no grace period. */
export const DEFAULT_GRACE_SECONDS = 3 * 86_400;

export interface ScheduleInput {
  /** Unix seconds. */
  start: number;
  intervalSeconds: number;
  trialSeconds: number;
  graceSeconds: number;
  pauseAt?: number;
  resumeAt?: number;
  /** The merchant submits this pull (1 for the first) late, by `lateSeconds`. */
  latePull?: number;
  lateSeconds?: number;
  /** Whether the merchant calls `record_failed_pull` once the late pull is overdue. */
  reportMissed?: boolean;
  /** Stop after this many successful pulls. */
  pulls: number;
}

export type ScheduleStatus = 'Created' | 'Paid' | 'Grace period' | 'Defaulted' | 'Paused' | 'Pull rejected' | 'Resumed';

export interface ScheduleEvent {
  at: number;
  status: ScheduleStatus;
  detail: string;
}

type Vault = Required<
  Pick<
    DecodedVault,
    'interval_seconds' | 'last_pull_timestamp' | 'grace_period_seconds' | 'payment_status' | 'is_paused' | 'trial_end_timestamp'
  >
>;

/** `record_failed_pull`: the due time comes from `last_pull_timestamp`, which is 0 before the first pull. */
export function recordFailedPull(vault: Vault, now: number): void {
  const due = vault.last_pull_timestamp + vault.interval_seconds;
  if (vault.payment_status === PAYMENT_STATUS.DEFAULTED || now <= due) return;
  vault.payment_status = now >= due + vault.grace_period_seconds ? PAYMENT_STATUS.DEFAULTED : PAYMENT_STATUS.GRACE_PERIOD;
}

/** The time and status checks of `pull_funds`, in the contract's order. Returns the error, or null when it pays. */
export function pullFunds(vault: Vault, now: number): string | null {
  if (vault.is_paused) return 'VaultPaused';
  if (now < vault.trial_end_timestamp) return 'Cannot pull funds during active free trial';
  const due = vault.last_pull_timestamp + vault.interval_seconds;
  if (vault.payment_status === PAYMENT_STATUS.DEFAULTED) return 'Vault is defaulted';
  // The transaction reverts here, so the contract does not keep the new status.
  if (vault.payment_status === PAYMENT_STATUS.GRACE_PERIOD && now >= due + vault.grace_period_seconds) return 'Vault is defaulted';
  if (vault.last_pull_timestamp !== 0 && now < due) return 'Too early to pull funds';
  vault.last_pull_timestamp = now;
  vault.payment_status = PAYMENT_STATUS.ACTIVE;
  return null;
}

/** Plays out a vault whose merchant pulls as soon as each payment is due, except for the late one. */
export function simulateSchedule(input: ScheduleInput): ScheduleEvent[] {
  const { start, intervalSeconds, trialSeconds, graceSeconds, pulls } = input;
  const vault: Vault = {
    interval_seconds: intervalSeconds,
    last_pull_timestamp: 0,
    grace_period_seconds: graceSeconds,
    payment_status: PAYMENT_STATUS.ACTIVE,
    is_paused: false,
    trial_end_timestamp: trialSeconds > 0 ? start + trialSeconds : 0,
  };
  const events: ScheduleEvent[] = [
    { at: start, status: 'Created', detail: trialSeconds > 0 ? 'The free trial starts. Pulls are rejected until it ends.' : 'The first pull is allowed right away.' },
  ];
  const nextDue = (now: number) => evaluateVaultBillingState(vault, now).nextPullTimestamp;

  let { pauseAt, resumeAt } = input;
  let paid = 0;
  let late = input.latePull !== undefined && (input.lateSeconds ?? 0) > 0;
  let due = nextDue(start);

  while (paid < pulls) {
    const isLate = late && paid + 1 === input.latePull;
    const attempt = isLate ? due + input.lateSeconds! : due;

    // A pause or resume that happens first changes what the pull sees.
    if (pauseAt !== undefined && pauseAt <= attempt) {
      vault.is_paused = true;
      events.push({ at: pauseAt, status: 'Paused', detail: 'The subscriber calls pause_vault.' });
      if (attempt < (resumeAt ?? Infinity)) {
        events.push({ at: attempt, status: 'Pull rejected', detail: `Pull ${paid + 1} fails with VaultPaused.` });
      }
      if (resumeAt === undefined) return events;
      vault.is_paused = false;
      vault.last_pull_timestamp = resumeAt;
      events.push({ at: resumeAt, status: 'Resumed', detail: 'The billing clock restarts. Time spent paused is not billed.' });
      if (due < resumeAt) late = false;
      due = nextDue(resumeAt);
      pauseAt = resumeAt = undefined;
      continue;
    }

    if (isLate && input.reportMissed) {
      recordFailedPull(vault, due + 1);
      const defaulted = vault.payment_status === PAYMENT_STATUS.DEFAULTED;
      events.push({
        at: due + 1,
        status: defaulted ? 'Defaulted' : 'Grace period',
        detail: defaulted
          ? 'The merchant reports a failed first pull. The contract counts from timestamp 0, so the vault defaults at once.'
          : 'The merchant calls record_failed_pull.',
      });
      if (defaulted) return events;
    }

    const error = pullFunds(vault, attempt);
    if (error) {
      events.push({ at: attempt, status: 'Defaulted', detail: `Pull ${paid + 1} fails: ${error}. The subscriber must create the vault again.` });
      return events;
    }
    paid += 1;
    if (isLate) late = false;
    events.push({ at: attempt, status: 'Paid', detail: isLate ? `Pull ${paid}, late. Later pulls move by the same delay.` : `Pull ${paid}.` });
    due = nextDue(attempt);
  }
  return events;
}
