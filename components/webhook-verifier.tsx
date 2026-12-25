'use client';

import { useState } from 'react';
import { ToolCard, ToolField, toolButton, toolInput, toolPanel, toolSecondaryButton } from '@/components/tool-card';
import { type VerificationStep, signWebhook, verifyWebhook } from '@/lib/webhook-signature';

const SAMPLE_SECRET = 'whsec_0123456789abcdef0123456789abcdef';
const SAMPLE_PAYLOAD = '{"event":"payment.settled","subscription_id":"b2a9e4c1"}';

const label = (ok: boolean | null) => (ok === null ? 'Skipped' : ok ? 'Passed' : 'Failed');

export function WebhookVerifier() {
  const [payload, setPayload] = useState('');
  const [header, setHeader] = useState('');
  const [secret, setSecret] = useState('');
  const [steps, setSteps] = useState<VerificationStep[]>([]);

  /** An old result must not sit next to new input. */
  const edit = (set: (value: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setSteps([]);
  };

  async function fillSample() {
    setPayload(SAMPLE_PAYLOAD);
    setSecret(SAMPLE_SECRET);
    setHeader(await signWebhook(SAMPLE_SECRET, SAMPLE_PAYLOAD, Math.floor(Date.now() / 1000), crypto.randomUUID()));
    setSteps([]);
  }

  return (
    <ToolCard
      title="Signature verifier"
      description="Check a delivery step by step. It runs in your browser: the secret and payload are never sent or stored."
    >
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSteps(await verifyWebhook({ header: header.trim(), payload, secret: secret.trim() }));
        }}
      >
        <ToolField id="wv-payload" label="Raw request body">
          <textarea id="wv-payload" rows={4} spellCheck={false} value={payload} onChange={edit(setPayload)} className={toolInput} />
        </ToolField>
        <ToolField id="wv-header" label="X-Orbit-Signature header">
          <input id="wv-header" spellCheck={false} value={header} onChange={edit(setHeader)} placeholder="t=...,n=...,v1=..." className={toolInput} />
        </ToolField>
        <ToolField id="wv-secret" label="Signing secret">
          <input id="wv-secret" type="password" autoComplete="off" value={secret} onChange={edit(setSecret)} placeholder="whsec_..." className={toolInput} />
        </ToolField>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={toolButton}>
            Verify
          </button>
          <button type="button" onClick={fillSample} className={toolSecondaryButton}>
            Fill in a signed sample
          </button>
        </div>
      </form>
      <ol aria-live="polite" aria-label="Verification steps" className="space-y-2">
        {steps.map(({ name, ok, detail }) => (
          <li key={name} className={toolPanel}>
            <strong>
              {name}: {label(ok)}
            </strong>
            <p className="mt-1 break-words">{detail}</p>
          </li>
        ))}
      </ol>
    </ToolCard>
  );
}
