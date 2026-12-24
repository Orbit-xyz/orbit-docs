'use client';

import { useState } from 'react';

const ALL_WALLETS = ['freighter', 'albedo', 'lobstr', 'hana', 'xbull'] as const;
type WalletId = (typeof ALL_WALLETS)[number];
type ThemeOption = 'auto' | 'light' | 'dark';
type RadiusOption = 'none' | 'sm' | 'md' | 'lg' | 'full';

const RADIUS_CLASS: Record<RadiusOption, string> = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-lg',
  lg: 'rounded-2xl',
  full: 'rounded-3xl',
};

const LIFECYCLE_EVENTS: Array<{ type: string; payload: string }> = [
  { type: 'orbit:ready', payload: '{ "type": "orbit:ready", "planId": "<uuid>" }' },
  { type: 'orbit:wallet_connected', payload: '{ "type": "orbit:wallet_connected", "address": "G..." }' },
  {
    type: 'orbit:subscribed',
    payload: '{ "type": "orbit:subscribed", "subscriptionId": "<uuid>", "planId": "<uuid>", "txHash": "<hex>" }',
  },
  { type: 'orbit:error', payload: '{ "type": "orbit:error", "message": "..." }' },
  { type: 'orbit:close', payload: '{ "type": "orbit:close" }' },
  {
    type: 'orbit:bridge_funds_arrived',
    payload: '{ "type": "orbit:bridge_funds_arrived", "address": "G...", "balance": "29.00" }',
  },
];

/**
 * Interactive configurator for `<OrbitCheckout />` props and lifecycle `postMessage` events.
 */
export function WidgetConfigurator() {
  const [planId, setPlanId] = useState('e2a0b3df-2015-4672-9721-a1e94c1408d7');
  const [apiUrl, setApiUrl] = useState('https://api.example.com');
  const [theme, setTheme] = useState<ThemeOption>('auto');
  const [accentColor, setAccentColor] = useState('#111827');
  const [borderRadius, setBorderRadius] = useState<RadiusOption>('md');
  const [allowedWallets, setAllowedWallets] = useState<WalletId[]>([...ALL_WALLETS]);
  const [demo, setDemo] = useState(false);
  const [requireConsent, setRequireConsent] = useState(true);
  const [termsUrl, setTermsUrl] = useState('https://example.com/terms');
  const [privacyUrl, setPrivacyUrl] = useState('https://example.com/privacy');
  const [selectedEvent, setSelectedEvent] = useState(LIFECYCLE_EVENTS[2]);
  const [copied, setCopied] = useState(false);

  function toggleWallet(wallet: WalletId) {
    setAllowedWallets((prev) =>
      prev.includes(wallet)
        ? prev.length > 1
          ? prev.filter((w) => w !== wallet)
          : prev
        : [...prev, wallet],
    );
  }

  const jsxSnippet = [
    '<OrbitCheckout',
    `  planId="${planId}"`,
    `  apiUrl="${apiUrl}"`,
    theme !== 'auto' ? `  theme="${theme}"` : null,
    accentColor !== '#6366f1' ? `  accentColor="${accentColor}"` : null,
    borderRadius !== 'md' ? `  borderRadius="${borderRadius}"` : null,
    allowedWallets.length !== ALL_WALLETS.length
      ? `  allowedWallets={${JSON.stringify(allowedWallets)}}`
      : null,
    demo ? '  demo' : null,
    requireConsent ? '  requireConsent' : null,
    requireConsent && termsUrl ? `  termsUrl="${termsUrl}"` : null,
    requireConsent && privacyUrl ? `  privacyUrl="${privacyUrl}"` : null,
    '/>',
  ]
    .filter(Boolean)
    .join('\n');

  async function copySnippet() {
    await navigator.clipboard?.writeText(jsxSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const previewDark = theme === 'dark';

  return (
    <div className="not-prose my-6 rounded-xl border bg-fd-card p-5 text-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h4 className="font-semibold text-fd-foreground">
            &lt;OrbitCheckout /&gt; Prop Configurator
          </h4>
          <p className="text-xs text-fd-muted-foreground">
            Customize Stellar Wallets Kit options, GDPR consent, and theming props.
          </p>
        </div>
        <button
          type="button"
          onClick={copySnippet}
          className="rounded-md border px-2.5 py-1 text-xs font-medium text-fd-foreground hover:bg-fd-muted"
        >
          {copied ? 'Copied JSX' : 'Copy JSX'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="wc-plan" className="mb-1 block text-xs font-medium text-fd-foreground">
                planId
              </label>
              <input
                id="wc-plan"
                type="text"
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="w-full rounded-lg border bg-fd-background px-2.5 py-1.5 font-mono text-xs text-fd-foreground"
              />
            </div>
            <div>
              <label htmlFor="wc-api" className="mb-1 block text-xs font-medium text-fd-foreground">
                apiUrl
              </label>
              <input
                id="wc-api"
                type="url"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                className="w-full rounded-lg border bg-fd-background px-2.5 py-1.5 font-mono text-xs text-fd-foreground"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="wc-theme" className="mb-1 block text-xs font-medium text-fd-foreground">
                theme
              </label>
              <select
                id="wc-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeOption)}
                className="w-full rounded-lg border bg-fd-background px-2.5 py-1.5 text-xs text-fd-foreground"
              >
                <option value="auto">auto</option>
                <option value="light">light</option>
                <option value="dark">dark</option>
              </select>
            </div>
            <div>
              <label htmlFor="wc-radius" className="mb-1 block text-xs font-medium text-fd-foreground">
                borderRadius
              </label>
              <select
                id="wc-radius"
                value={borderRadius}
                onChange={(e) => setBorderRadius(e.target.value as RadiusOption)}
                className="w-full rounded-lg border bg-fd-background px-2.5 py-1.5 text-xs text-fd-foreground"
              >
                <option value="none">none</option>
                <option value="sm">sm</option>
                <option value="md">md</option>
                <option value="lg">lg</option>
                <option value="full">full</option>
              </select>
            </div>
            <div>
              <label htmlFor="wc-accent" className="mb-1 block text-xs font-medium text-fd-foreground">
                accentColor
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="wc-accent"
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border bg-fd-background"
                />
                <span className="font-mono text-xs text-fd-muted-foreground">{accentColor}</span>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs font-medium text-fd-foreground">allowedWallets</div>
            <div className="flex flex-wrap gap-2">
              {ALL_WALLETS.map((wallet) => (
                <label
                  key={wallet}
                  className="flex cursor-pointer items-center gap-1.5 rounded border bg-fd-background px-2 py-1 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={allowedWallets.includes(wallet)}
                    onChange={() => toggleWallet(wallet)}
                  />
                  <span className="capitalize">{wallet}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={requireConsent}
                onChange={(e) => setRequireConsent(e.target.checked)}
              />
              <span>requireConsent</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
              <span>demo (offline preview option)</span>
            </label>
          </div>

          {requireConsent && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="wc-terms" className="mb-1 block text-xs text-fd-muted-foreground">
                  termsUrl
                </label>
                <input
                  id="wc-terms"
                  type="url"
                  value={termsUrl}
                  onChange={(e) => setTermsUrl(e.target.value)}
                  className="w-full rounded-lg border bg-fd-background px-2.5 py-1.5 font-mono text-xs text-fd-foreground"
                />
              </div>
              <div>
                <label htmlFor="wc-privacy" className="mb-1 block text-xs text-fd-muted-foreground">
                  privacyUrl
                </label>
                <input
                  id="wc-privacy"
                  type="url"
                  value={privacyUrl}
                  onChange={(e) => setPrivacyUrl(e.target.value)}
                  className="w-full rounded-lg border bg-fd-background px-2.5 py-1.5 font-mono text-xs text-fd-foreground"
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div
            className={`border p-4 transition-colors ${RADIUS_CLASS[borderRadius]} ${
              previewDark
                ? 'border-neutral-800 bg-neutral-950 text-white'
                : 'border-neutral-200 bg-white text-neutral-900'
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-xs opacity-60">Orbit Checkout Preview</div>
                <div className="font-semibold">Pro Monthly · 29.00 USDC / 30d</div>
              </div>
              {demo && (
                <span className="rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wider opacity-75">
                  Demo
                </span>
              )}
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {allowedWallets.map((w) => (
                <span
                  key={w}
                  className="rounded border border-current/20 px-2 py-0.5 text-[11px] capitalize opacity-80"
                >
                  {w}
                </span>
              ))}
            </div>

            {requireConsent && (
              <div className="mb-3 rounded border border-current/15 p-2 text-[11px] opacity-80">
                ☐ I agree to the {termsUrl ? 'Terms of Service' : 'Terms'}
                {privacyUrl ? ' and Privacy Policy' : ''} and authorize recurring billing of 29.00
                USDC every 30 days until cancelled.
              </div>
            )}

            <div
              className={`px-3 py-2 text-center text-xs font-semibold text-white ${RADIUS_CLASS[borderRadius]}`}
              style={{ backgroundColor: accentColor }}
            >
              Connect Wallet &amp; Subscribe
            </div>
          </div>

          <pre tabIndex={0} className="overflow-x-auto rounded-lg border bg-fd-background p-3 font-mono text-xs text-fd-foreground">
            {jsxSnippet}
          </pre>
        </div>
      </div>

      <div className="mt-5 border-t pt-4">
        <div className="mb-2 text-xs font-medium text-fd-foreground">
          Lifecycle <code className="text-xs">window.postMessage</code> Events
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {LIFECYCLE_EVENTS.map((ev) => (
            <button
              key={ev.type}
              type="button"
              onClick={() => setSelectedEvent(ev)}
              className={`rounded border px-2 py-0.5 font-mono text-xs ${
                selectedEvent.type === ev.type
                  ? 'bg-fd-primary text-fd-primary-foreground'
                  : 'bg-fd-background text-fd-muted-foreground hover:text-fd-foreground'
              }`}
            >
              {ev.type}
            </button>
          ))}
        </div>
        <pre tabIndex={0} className="overflow-x-auto rounded-lg border bg-fd-background p-3 font-mono text-xs text-fd-foreground">
          {selectedEvent.payload}
        </pre>
      </div>
    </div>
  );
}
