/** Orbit signs `<timestamp>.<nonce>.<raw body>` and receivers refuse deliveries older than this. */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

export interface ParsedSignature {
  timestamp: number;
  nonce: string;
  signatures: string[];
}

export interface VerificationStep {
  name: 'Header format' | 'Timestamp' | 'Signature';
  /** `null` when an earlier failure means the step could not run. */
  ok: boolean | null;
  detail: string;
}

/** Mirrors `parseSignatureHeader` in Orbit's `apps/backend/webhooks.js`. */
export function parseSignatureHeader(header: string): ParsedSignature | null {
  let timestamp: number | null = null;
  let nonce: string | null = null;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value);
    else if (key === 'n' && /^[0-9a-f-]{36}$/i.test(value)) nonce = value;
    else if (key === 'v1' && /^[0-9a-f]{64}$/i.test(value)) signatures.push(value.toLowerCase());
  }
  return timestamp !== null && nonce && signatures.length > 0 ? { timestamp, nonce, signatures } : null;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function signWebhook(secret: string, payload: string, timestamp: number, nonce: string): Promise<string> {
  return `t=${timestamp},n=${nonce},v1=${await hmacHex(secret, `${timestamp}.${nonce}.${payload}`)}`;
}

function missingParts(header: string): string {
  const missing = [
    [/(^|,)\s*t=\d+\s*(,|$)/, 't=<unix seconds>'],
    [/(^|,)\s*n=[0-9a-f-]{36}\s*(,|$)/i, 'n=<uuid>'],
    [/(^|,)\s*v1=[0-9a-f]{64}\s*(,|$)/i, 'v1=<64 hex characters>'],
  ] as const;
  return missing.filter(([pattern]) => !pattern.test(header)).map(([, label]) => label).join(', ');
}

/** Runs every check a receiver should run, and says which one fails. */
export async function verifyWebhook(
  { header, payload, secret }: { header: string; payload: string; secret: string },
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<VerificationStep[]> {
  const parsed = parseSignatureHeader(header);
  if (!parsed) {
    return [
      { name: 'Header format', ok: false, detail: `Missing or malformed: ${missingParts(header) || 'one or more parts'}.` },
      { name: 'Timestamp', ok: null, detail: 'Not checked. The header could not be read.' },
      { name: 'Signature', ok: null, detail: 'Not checked. The header could not be read.' },
    ];
  }

  const age = nowSeconds - parsed.timestamp;
  const fresh = Math.abs(age) <= WEBHOOK_TOLERANCE_SECONDS;
  const distance = age >= 0 ? `${age} seconds ago` : `${-age} seconds in the future`;
  const steps: VerificationStep[] = [
    { name: 'Header format', ok: true, detail: 'Found t, n and v1.' },
    {
      name: 'Timestamp',
      ok: fresh,
      detail: `Signed ${distance}. The limit is ${WEBHOOK_TOLERANCE_SECONDS} seconds either way.`,
    },
  ];

  if (!secret) return [...steps, { name: 'Signature', ok: null, detail: 'Not checked. Enter the signing secret.' }];
  const expected = await hmacHex(secret, `${parsed.timestamp}.${parsed.nonce}.${payload}`);
  const ok = parsed.signatures.includes(expected);
  return [
    ...steps,
    {
      name: 'Signature',
      ok,
      detail: ok
        ? 'The HMAC matches.'
        : 'The HMAC does not match. Check the secret, and that the payload is the exact raw body, not re-formatted JSON.',
    },
  ];
}
