'use client';

import { useRef, useState } from 'react';
import { ToolCard, ToolField, toolButton, toolInput, toolPanel, toolSecondaryButton } from '@/components/tool-card';
import { IdempotencyStore, type IdempotentResponse } from '@/lib/idempotency';

export function IdempotencyDemo() {
  const store = useRef(new IdempotencyStore());
  const plans = useRef(0);
  const [key, setKey] = useState('create-pro-monthly');
  const [amount, setAmount] = useState('290000000');
  const [failing, setFailing] = useState(false);
  const [log, setLog] = useState<(IdempotentResponse & { id: number })[]>([]);

  function send() {
    const body = { name: 'Pro Monthly', usdc_amount: Number(amount), interval_seconds: 2_592_000 };
    const response = store.current.send({ key, path: '/plans', body }, () => {
      if (failing) return { status: 500, body: { error: 'Database unavailable' } };
      if (!Number.isInteger(body.usdc_amount) || body.usdc_amount <= 0) {
        return { status: 400, body: { error: 'usdc_amount must be greater than 0' } };
      }
      plans.current += 1;
      return { status: 201, body: { message: 'Plan created successfully', plan: { id: `plan-${plans.current}`, ...body } } };
    });
    setLog((entries) => [{ ...response, id: entries.length + 1 }, ...entries]);
  }

  return (
    <ToolCard
      title="Idempotency simulator"
      description="Send the same POST /plans twice and see the stored response come back. This runs the API's rules in your browser and calls no server."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ToolField id="id-key" label="Idempotency-Key">
          <input id="id-key" value={key} onChange={(e) => setKey(e.target.value)} className={toolInput} />
        </ToolField>
        <ToolField id="id-amount" label="usdc_amount (raw units)">
          <input id="id-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={toolInput} />
        </ToolField>
      </div>
      <label className="flex items-center gap-2 text-xs text-fd-foreground">
        <input type="checkbox" checked={failing} onChange={(e) => setFailing(e.target.checked)} />
        Make the server fail with a 500
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={send} className={toolButton}>
          Send request
        </button>
        <button
          type="button"
          className={toolSecondaryButton}
          onClick={() => {
            store.current = new IdempotencyStore();
            plans.current = 0;
            setLog([]);
          }}
        >
          Reset
        </button>
      </div>
      <p className="text-xs text-fd-foreground">
        Plans created: <strong>{log.filter((entry) => entry.executed && entry.status === 201).length}</strong>
      </p>
      <ol aria-live="polite" className="space-y-2">
        {log.map((entry) => (
          <li key={entry.id} className={toolPanel}>
            <div className="mb-1">
              Request {entry.id}: <strong>{entry.status}</strong>{' '}
              {entry.executed ? 'The route ran.' : entry.headers['Idempotent-Replayed'] ? 'Replayed. The route did not run.' : 'Rejected. The route did not run.'}
            </div>
            <pre tabIndex={0} className="overflow-x-auto font-mono text-fd-foreground">
              {[...Object.entries(entry.headers).map(([name, value]) => `${name}: ${value}`), JSON.stringify(entry.body)].join('\n')}
            </pre>
          </li>
        ))}
      </ol>
    </ToolCard>
  );
}
