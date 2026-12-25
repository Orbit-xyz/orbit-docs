import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { POST } from '../app/api/webhooks/orbit/route.ts';
import { verifySignature } from './verify.ts';

const SECRET = 'whsec_0123456789abcdef0123456789abcdef';

test('accepts a signature made by the Orbit backend', () => {
  // Produced by signWebhookPayload in Orbit's apps/backend/webhooks.js.
  const header =
    't=1766572800,n=3f9a8b2e-6c41-4d7e-a0b5-1e2f3c4d5a6b,v1=51b84a97e26735f002dbcf2f9d623a79bd21505fbaf54afea93047f83c31ec54';
  assert.equal(verifySignature(header, Buffer.from('{"event":"payment.settled","note":"é"}'), SECRET, 1766572800), true);
});

test('handles a signed delivery once and refuses everything else', async (t) => {
  const log = t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'error', () => {});
  const send = (body: string, { secret = SECRET, id = 'delivery-1' as string | null } = {}) => {
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = randomUUID();
    const v1 = createHmac('sha256', secret).update(`${timestamp}.${nonce}.${body}`).digest('hex');
    const headers = new Headers({ 'X-Orbit-Signature': `t=${timestamp},n=${nonce},v1=${v1}`, 'X-Orbit-Event': 'subscription.created' });
    if (id) headers.set('X-Orbit-Delivery', id);
    return POST(new Request('http://localhost/api/webhooks/orbit', { method: 'POST', headers, body }));
  };

  // Without a configured secret, nothing may pass.
  assert.equal((await send('{}', { secret: 'x' })).status, 401);
  process.env.ORBIT_WEBHOOK_SECRET = SECRET;
  assert.equal((await send('{}', { secret: 'whsec_other' })).status, 401);
  assert.equal((await send('{}', { id: null })).status, 400);
  assert.equal((await send('not json')).status, 500);
  assert.deepEqual(await (await send('{"a":1}')).json(), { received: true });
  assert.deepEqual(await (await send('{"a":1}')).json(), { received: true, duplicate: true });
  assert.deepEqual(log.mock.calls.map((call) => call.arguments), [['subscription.created', { a: 1 }]]);
});
