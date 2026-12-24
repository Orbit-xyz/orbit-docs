'use client';

import { useState } from 'react';
import { ToolCard, ToolField, toolInput, toolPanel } from '@/components/tool-card';
import {
  PAYMENT_LINK_DEFAULTS,
  type PaymentLinkDraft,
  paymentLinkBody,
  readableTextColor,
  validatePaymentLink,
} from '@/lib/payment-link';

type TextField = Exclude<keyof PaymentLinkDraft, 'collect_email' | 'collect_discord'>;

const TEXT_FIELDS: { name: TextField; label: string }[] = [
  { name: 'plan_id', label: 'plan_id' },
  { name: 'title', label: 'title' },
  { name: 'headline', label: 'headline (optional)' },
  { name: 'cta_text', label: 'cta_text' },
  { name: 'accent_color', label: 'accent_color' },
  { name: 'terms_url', label: 'terms_url (optional)' },
  { name: 'redirect_url', label: 'redirect_url (optional)' },
  { name: 'logo_url', label: 'logo_url (optional)' },
];

export function PaymentLinkBuilder() {
  const [draft, setDraft] = useState<PaymentLinkDraft>({
    plan_id: '7c1e2d4a-0f6b-4a8e-9d51-3b2c9a1f6e20',
    title: 'Pro Monthly',
    headline: 'Everything in Pro, billed monthly in USDC',
    logo_url: '',
    terms_url: '',
    cta_text: PAYMENT_LINK_DEFAULTS.cta_text,
    accent_color: '#0F766E',
    redirect_url: '',
    collect_email: true,
    collect_discord: false,
  });
  const errors = validatePaymentLink(draft);
  const valid = Object.keys(errors).length === 0;
  const accent = errors.accent_color ? PAYMENT_LINK_DEFAULTS.accent_color : draft.accent_color;
  const curl = `curl -X POST http://localhost:3001/payment-links \\
  -H "Authorization: Bearer $ORBIT_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(paymentLinkBody(draft), null, 2).replace(/'/g, "'\\''")}'`;

  return (
    <ToolCard
      title="Payment link builder"
      description="Fill in the fields to get the request and an approximate preview of the checkout. Nothing is sent."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          {TEXT_FIELDS.map(({ name, label }) => (
            <ToolField key={name} id={`pl-${name}`} label={label} error={errors[name]}>
              <input
                id={`pl-${name}`}
                value={draft[name]}
                aria-invalid={errors[name] ? true : undefined}
                aria-describedby={errors[name] ? `pl-${name}-error` : undefined}
                onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
                className={toolInput}
              />
            </ToolField>
          ))}
          {(['collect_email', 'collect_discord'] as const).map((name) => (
            <label key={name} className="flex items-center gap-2 text-xs text-fd-foreground">
              <input type="checkbox" checked={draft[name]} onChange={(e) => setDraft({ ...draft, [name]: e.target.checked })} />
              {name}
            </label>
          ))}
        </div>

        <div role="group" aria-label="Checkout preview" className="h-fit space-y-3 rounded-lg border bg-fd-background p-5">
          <p className="text-lg font-semibold break-words text-fd-foreground">{draft.title.trim() || 'Untitled'}</p>
          {draft.headline.trim() && <p className="text-xs break-words text-fd-muted-foreground">{draft.headline}</p>}
          <p className="text-xs text-fd-muted-foreground">Price and interval come from the plan.</p>
          {draft.collect_email && <div className="rounded border px-3 py-2 text-xs text-fd-muted-foreground">Email</div>}
          {draft.collect_discord && <div className="rounded border px-3 py-2 text-xs text-fd-muted-foreground">Discord handle</div>}
          {draft.terms_url.trim() && <p className="text-xs text-fd-foreground">☐ I agree to the terms</p>}
          <div
            className="rounded-lg px-4 py-2 text-center text-xs font-semibold break-words"
            style={{ backgroundColor: accent, color: readableTextColor(accent) }}
          >
            {draft.cta_text.trim() || PAYMENT_LINK_DEFAULTS.cta_text}
          </div>
        </div>
      </div>

      {valid ? (
        <pre tabIndex={0} className={`${toolPanel} overflow-x-auto font-mono`}>
          {curl}
        </pre>
      ) : (
        <p className="text-xs text-fd-foreground">Fix the highlighted fields to get the request.</p>
      )}
    </ToolCard>
  );
}
