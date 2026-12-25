import { createHmac, timingSafeEqual } from 'node:crypto';

/** Orbit signs `<timestamp>.<nonce>.<raw body>`. Older deliveries than this are refused. */
const TOLERANCE_SECONDS = 300;

/**
 * Checks an `X-Orbit-Signature` header: `t=<unix seconds>,n=<uuid>,v1=<hex HMAC-SHA256>`.
 * `rawBody` must be the exact bytes received, not parsed and re-serialized JSON.
 */
export function verifySignature(
  header: string | undefined,
  rawBody: Buffer,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!header || !secret) return false;
  const parts = header.split(',').map((part) => part.trim().split('=') as [string, string | undefined]);
  const find = (key: string) => parts.find(([name]) => name === key)?.[1];

  const timestamp = find('t');
  const nonce = find('n');
  if (!timestamp || !/^\d+$/.test(timestamp) || !nonce) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${nonce}.`).update(rawBody).digest();
  return parts.some(([name, value]) => {
    if (name !== 'v1' || !value || !/^[0-9a-f]{64}$/i.test(value)) return false;
    return timingSafeEqual(Buffer.from(value, 'hex'), expected);
  });
}
