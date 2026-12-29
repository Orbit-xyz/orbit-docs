import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { type Access, type AccessChange, accessFor, createBillingHandler } from './billing.ts';

const ID = '54a53e6f-8950-4546-87b9-d971db5d5cc2';

function setup(t: TestContext) {
  const orbit = { status: 'active', http: 200 };
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url}`);
    assert.deepEqual(init.headers, { Authorization: 'Bearer orb_test_1' });
    if (url.endsWith('/recovery-link')) return Response.json({ recovery_url: 'https://pay/new' });
    return Response.json({ subscription: { status: orbit.status } }, { status: orbit.http });
  });
  const store = new Map<string, Access>();
  const changes: AccessChange[] = [];
  const onChange = t.mock.fn((change: AccessChange) => void changes.push(change));
  const handle = createBillingHandler({ apiUrl: 'http://orbit', apiKey: 'orb_test_1', store, onChange });
  const send = (event: string, fields: object = { subscription_id: ID }) =>
    handle({ id: event, event, payload: { event, ...fields } });
  return { orbit, calls, store, changes, onChange, send };
}

test('gives access by status', () => {
  assert.deepEqual(
    ['active', 'cancelling', 'past_due', 'cancelled', 'pending_vault', 'something_new'].map(accessFor),
    ['full', 'full', 'payment_problem', 'none', 'none', 'none'],
  );
});

test('follows a payment that fails and recovers, and tells the customer once each time', async (t) => {
  const { orbit, changes, send } = setup(t);
  await send('subscription.created');
  orbit.status = 'past_due';
  await send('subscription.past_due', { subscription_id: ID, recovery_url: 'https://pay/1' });
  await send('dunning.reminder_sent', { subscription_id: ID, recovery_url: 'https://pay/2' });
  orbit.status = 'active';
  await send('dunning.recovered');
  assert.deepEqual(changes, [
    { subscriptionId: ID, access: 'full' },
    { subscriptionId: ID, access: 'payment_problem', recoveryUrl: 'https://pay/1' },
    { subscriptionId: ID, access: 'full' },
  ]);
});

test('believes the API, not an old event', async (t) => {
  const { store, send } = setup(t);
  await send('subscription.past_due');
  assert.equal(store.get(ID), 'full');
});

test('asks for a recovery link when the event has none', async (t) => {
  const { orbit, calls, changes, send } = setup(t);
  orbit.status = 'past_due';
  await send('dunning.attempt_failed');
  assert.equal(changes[0].recoveryUrl, 'https://pay/new');
  assert.equal(calls[1], `POST http://orbit/subscriptions/${ID}/recovery-link`);
});

test('removes access from an unknown subscription, and ignores events without one', async (t) => {
  const { orbit, calls, store, send } = setup(t);
  await send('plan.price_changed', { plan_id: 'p1' });
  assert.equal(calls.length, 0);
  orbit.http = 404;
  await send('subscription.cancelled');
  assert.equal(store.get(ID), 'none');
});

test('saves nothing when the API or the email fails, so that the retry works', async (t) => {
  const { orbit, store, changes, onChange, send } = setup(t);
  orbit.http = 503;
  await assert.rejects(send('subscription.created'), /HTTP 503/);
  orbit.http = 200;
  onChange.mock.mockImplementationOnce(() => {
    throw new Error('email is down');
  });
  await assert.rejects(send('subscription.created'), /email is down/);
  assert.equal(store.size, 0);
  await send('subscription.created');
  assert.equal(changes.length, 1);
});
