import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { type Delivery, createApp } from './app.ts';
import { verifySignature } from './verify.ts';

const SECRET = 'whsec_0123456789abcdef0123456789abcdef';
const BODY = '{"event":"payment.settled","note":"é"}';
// Produced by signWebhookPayload in Orbit's apps/backend/webhooks.js.
const HEADER =
  't=1766572800,n=3f9a8b2e-6c41-4d7e-a0b5-1e2f3c4d5a6b,v1=51b84a97e26735f002dbcf2f9d623a79bd21505fbaf54afea93047f83c31ec54';
const SIGNED_AT = 1766572800;

test('accepts a signature made by the Orbit backend', () => {
  assert.equal(verifySignature(HEADER, Buffer.from(BODY), SECRET, SIGNED_AT + 300), true);
});

test('rejects changed, old and malformed deliveries', () => {
  const check = (header: string | undefined, body = BODY, secret = SECRET, now = SIGNED_AT) =>
    verifySignature(header, Buffer.from(body), secret, now);
  assert.equal(check(HEADER, BODY + ' '), false);
  assert.equal(check(HEADER, BODY, 'whsec_other'), false);
  assert.equal(check(HEADER, BODY, SECRET, SIGNED_AT + 301), false);
  assert.equal(check(HEADER.replace('t=1766572800', 't=1766572801')), false);
  assert.equal(check(undefined), false);
  assert.equal(check('v1=abc'), false);
});

test('handles each delivery once, and again only after a failure', async (t) => {
  const handled: Delivery[] = [];
  let fail = true;
  const server = createApp(SECRET, (delivery) => {
    if (fail) throw new Error('Database unavailable');
    handled.push(delivery);
  }).listen(0);
  t.after(() => server.close());
  t.mock.method(console, 'error', () => {});
  const { port } = server.address() as AddressInfo;

  const send = (signature?: string) => {
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = randomUUID();
    const v1 = createHmac('sha256', SECRET).update(`${timestamp}.${nonce}.${BODY}`).digest('hex');
    return fetch(`http://localhost:${port}/webhooks/orbit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Orbit-Signature': signature ?? `t=${timestamp},n=${nonce},v1=${v1}`,
        'X-Orbit-Event': 'payment.settled',
        'X-Orbit-Delivery': 'delivery-1',
      },
      body: BODY,
    });
  };

  assert.equal((await send('t=1,n=x,v1=y')).status, 401);
  assert.equal((await send()).status, 500);
  fail = false;
  assert.deepEqual(await (await send()).json(), { received: true });
  assert.deepEqual(await (await send()).json(), { received: true, duplicate: true });
  assert.equal(handled.length, 1);
  assert.deepEqual(handled[0], { id: 'delivery-1', event: 'payment.settled', payload: JSON.parse(BODY) });
});
