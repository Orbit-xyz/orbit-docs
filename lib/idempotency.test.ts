import { describe, expect, it, vi } from 'vitest';
import { IdempotencyStore, canonicalize } from './idempotency';

const created = () => ({ status: 201, body: { id: 'plan-1' } });
const request = { key: 'k', path: '/plans', body: { a: 1, b: { c: 2, d: 3 } } };

describe('IdempotencyStore', () => {
  it('replays the stored response without running the route again', () => {
    const store = new IdempotencyStore();
    const route = vi.fn(created);
    expect(store.send(request, route)).toMatchObject({ status: 201, executed: true, headers: {} });
    expect(store.send({ ...request, key: ' k ', body: { b: { d: 3, c: 2 }, a: 1 } }, route)).toMatchObject({
      status: 201,
      body: { id: 'plan-1' },
      executed: false,
      headers: { 'Idempotent-Replayed': 'true' },
    });
    expect(route).toHaveBeenCalledTimes(1);
  });

  it('replays a validation error, but runs again after a server error', () => {
    const store = new IdempotencyStore();
    store.send(request, () => ({ status: 400, body: {} }));
    expect(store.send(request, created)).toMatchObject({ status: 400, executed: false });
    store.send({ ...request, key: 'other' }, () => ({ status: 500, body: {} }));
    expect(store.send({ ...request, key: 'other' }, created)).toMatchObject({ status: 201, executed: true });
  });

  it('rejects a reused key for another body or path, and malformed keys', () => {
    const store = new IdempotencyStore();
    store.send(request, created);
    expect(store.send({ ...request, body: { a: 2 } }, created).status).toBe(422);
    expect(store.send({ ...request, path: '/subscriptions' }, created).status).toBe(422);
    expect(store.send({ ...request, key: ' ' }, created).status).toBe(400);
    expect(store.send({ ...request, key: 'x'.repeat(256) }, created).status).toBe(400);
  });

  it('forgets a key after 24 hours', () => {
    const store = new IdempotencyStore();
    store.send(request, created, 0);
    expect(store.send(request, created, 86_399_999).executed).toBe(false);
    expect(store.send(request, created, 86_400_000).executed).toBe(true);
  });

  it('keeps array order when sorting keys', () => {
    expect(JSON.stringify(canonicalize({ b: [2, 1], a: null }))).toBe('{"a":null,"b":[2,1]}');
  });
});
