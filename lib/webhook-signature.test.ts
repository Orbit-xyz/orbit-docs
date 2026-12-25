import { describe, expect, it } from 'vitest';
import { parseSignatureHeader, signWebhook, verifyWebhook } from './webhook-signature';

const secret = 'whsec_0123456789abcdef0123456789abcdef';
const payload = '{"event":"payment.settled","note":"é"}';
const signedAt = 1766572800;
const nonce = '3f9a8b2e-6c41-4d7e-a0b5-1e2f3c4d5a6b';
// Produced by signWebhookPayload in Orbit's apps/backend/webhooks.js.
const header = `t=${signedAt},n=${nonce},v1=51b84a97e26735f002dbcf2f9d623a79bd21505fbaf54afea93047f83c31ec54`;

const results = async (input: Partial<{ header: string; payload: string; secret: string }>, now = signedAt) =>
  (await verifyWebhook({ header, payload, secret, ...input }, now)).map((step) => step.ok);

describe('webhook signatures', () => {
  it('matches the signature made by the Orbit backend', async () => {
    expect(await signWebhook(secret, payload, signedAt, nonce)).toBe(header);
    expect(await results({})).toEqual([true, true, true]);
  });

  it('allows 300 seconds either way, and still checks the signature after that', async () => {
    expect(await results({}, signedAt + 300)).toEqual([true, true, true]);
    expect(await results({}, signedAt - 300)).toEqual([true, true, true]);
    expect(await results({}, signedAt + 301)).toEqual([true, false, true]);
    expect((await verifyWebhook({ header, payload, secret }, signedAt - 301))[1]).toMatchObject({
      ok: false,
      detail: expect.stringContaining('301 seconds in the future'),
    });
  });

  it('fails the signature when the payload, secret, timestamp or nonce changes', async () => {
    expect(await results({ payload: `${payload} ` })).toEqual([true, true, false]);
    expect(await results({ secret: 'whsec_other' })).toEqual([true, true, false]);
    expect(await results({ header: header.replace(String(signedAt), String(signedAt + 1)) })).toEqual([true, true, false]);
    expect(await results({ header: header.replace('n=3', 'n=4') })).toEqual([true, true, false]);
    expect(await results({ secret: '' })).toEqual([true, true, null]);
  });

  it('accepts any of several v1 values, as during a secret rotation', async () => {
    expect(await results({ header: header.replace('v1=', `v1=${'0'.repeat(64)},v1=`) })).toEqual([true, true, true]);
  });

  it('names the parts that are missing', async () => {
    const [step, ...rest] = await verifyWebhook({ header: `t=1,v1=${'a'.repeat(64)}`, payload, secret });
    expect(step.detail).toBe('Missing or malformed: n=<uuid>.');
    expect(rest.map(({ ok }) => ok)).toEqual([null, null]);
    expect(parseSignatureHeader('')).toBeNull();
    expect(parseSignatureHeader('sha256=abc')).toBeNull();
  });
});
