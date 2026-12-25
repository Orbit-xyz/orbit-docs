'use client';

import { useState } from 'react';
import { ToolCard, ToolField, toolInput, toolPanel } from '@/components/tool-card';
import { DEFAULT_GRACE_SECONDS, type ScheduleEvent, simulateSchedule } from '@/lib/billing-schedule';
import { formatTokenUnits, parseTokenUnits } from '@/lib/orbit-utils';

const DAY = 86_400;
const PULLS = 6;

const wholeDays = (text: string) => (/^\d{1,4}$/.test(text) ? Number(text) : null);
const toUnix = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;

export function BillingScheduleSimulator() {
  const [form, setForm] = useState({
    amount: '29', start: '2027-01-01', interval: '30', trial: '0', grace: '3', pause: '', resume: '', latePull: '2', lateDays: '0',
  });
  const [reportMissed, setReportMissed] = useState(true);
  const hasTrial = (wholeDays(form.trial) ?? 0) > 0;

  const errors: Partial<Record<keyof typeof form, string>> = {};
  let amount = 0n;
  try {
    amount = parseTokenUnits(form.amount);
    if (amount <= 0n) errors.amount = 'Must be greater than zero.';
  } catch (error) {
    errors.amount = `${(error as Error).message}.`;
  }
  const start = toUnix(form.start);
  if (!Number.isFinite(start)) errors.start = 'Pick a date.';
  if (!wholeDays(form.interval)) errors.interval = 'Must be a whole number of days, at least 1.';
  for (const name of ['trial', 'grace', 'lateDays'] as const) {
    if (wholeDays(form[name]) === null) errors[name] = 'Must be a whole number of days.';
  }
  const latePull = wholeDays(form.latePull);
  if (!latePull || latePull > PULLS) errors.latePull = `Must be from 1 to ${PULLS}.`;
  const pauseAt = form.pause ? toUnix(form.pause) : undefined;
  const resumeAt = form.resume ? toUnix(form.resume) : undefined;
  if (pauseAt !== undefined && pauseAt <= start) errors.pause = 'Must be after the start date.';
  if (resumeAt !== undefined && (pauseAt === undefined || resumeAt <= pauseAt)) errors.resume = 'Must be after the pause date.';

  const valid = Object.keys(errors).length === 0;
  const events: ScheduleEvent[] = valid
    ? simulateSchedule({
        start,
        intervalSeconds: wholeDays(form.interval)! * DAY,
        trialSeconds: wholeDays(form.trial)! * DAY,
        graceSeconds: hasTrial ? DEFAULT_GRACE_SECONDS : wholeDays(form.grace)! * DAY,
        pauseAt,
        resumeAt,
        latePull: latePull!,
        lateSeconds: wholeDays(form.lateDays)! * DAY,
        reportMissed,
        pulls: PULLS,
      })
    : [];
  const paid = events.filter(({ status }) => status === 'Paid').length;

  const field = (name: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = { inputMode: 'numeric' }) => (
    <ToolField id={`bs-${name}`} label={label} error={errors[name]}>
      <input
        id={`bs-${name}`}
        value={form[name]}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `bs-${name}-error` : undefined}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className={`${toolInput} disabled:opacity-60`}
        {...props}
      />
    </ToolField>
  );

  return (
    <ToolCard
      title="Billing schedule simulator"
      description={`See when each of the first ${PULLS} pulls can happen. It follows the contract source on main and assumes the merchant pulls as soon as a payment is due.`}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {field('amount', 'Amount per interval (USDC)', { inputMode: 'decimal' })}
        {field('start', 'Vault created', { type: 'date' })}
        {field('interval', 'Interval (days)')}
        {field('trial', 'Free trial (days)')}
        {field('grace', 'Grace period (days)', hasTrial ? { disabled: true, value: '3' } : { inputMode: 'numeric' })}
        {field('pause', 'Paused on (optional)', { type: 'date' })}
        {field('resume', 'Resumed on (optional)', { type: 'date' })}
        {field('latePull', 'Late pull number')}
        {field('lateDays', 'Days late')}
      </div>
      <label className="flex items-center gap-2 text-xs text-fd-foreground">
        <input type="checkbox" checked={reportMissed} onChange={(e) => setReportMissed(e.target.checked)} />
        The merchant reports the late pull with record_failed_pull
      </label>
      {hasTrial && (
        <p className="text-xs text-fd-foreground">Vaults with a trial always use the default grace period of 3 days.</p>
      )}
      {valid ? (
        <>
          <p aria-live="polite" className="text-xs text-fd-foreground">
            <strong>{formatTokenUnits(amount * BigInt(paid))} USDC</strong> collected in {paid} {paid === 1 ? 'pull' : 'pulls'}.
          </p>
          <ol aria-label="Billing timeline" className="space-y-2">
            {events.map(({ at, status, detail }) => (
              <li key={`${at}-${status}`} className={toolPanel}>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <strong>{status}</strong>
                  <time dateTime={new Date(at * 1000).toISOString()}>{new Date(at * 1000).toISOString().slice(0, 10)}</time>
                </div>
                <p className="mt-1 break-words">{detail}</p>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="text-xs text-fd-foreground">Fix the highlighted fields to see the schedule.</p>
      )}
    </ToolCard>
  );
}
