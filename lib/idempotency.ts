export interface IdempotentRequest {
  key: string;
  path: string;
  body: unknown;
}

export interface IdempotentResponse {
  status: number;
  body: unknown;
  headers: Record<string, string>;
  /** Whether the route ran, or the answer came from the stored key. */
  executed: boolean;
}

const TTL_MS = 24 * 60 * 60 * 1000;

/** Sorts object keys, so `{a, b}` and `{b, a}` count as the same body. */
export function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, inner]) => [key, canonicalize(inner)]),
    );
  }
  return value;
}

/** In-memory model of how the Merchant API treats `Idempotency-Key`. */
export class IdempotencyStore {
  private records = new Map<string, { path: string; body: string; status: number; response: unknown; at: number }>();

  send(
    { key: rawKey, path, body }: IdempotentRequest,
    route: () => { status: number; body: unknown },
    now: number = Date.now(),
  ): IdempotentResponse {
    const key = rawKey.trim();
    if (!key || key.length > 255) {
      return {
        status: 400,
        body: { error: 'Idempotency-Key header must be between 1 and 255 characters' },
        headers: {},
        executed: false,
      };
    }

    const hash = JSON.stringify(canonicalize(body ?? {}));
    const stored = this.records.get(key);
    if (stored && now - stored.at < TTL_MS) {
      if (stored.path !== path || stored.body !== hash) {
        return {
          status: 422,
          body: { error: 'Idempotency-Key has already been used with a different request' },
          headers: {},
          executed: false,
        };
      }
      return {
        status: stored.status,
        body: stored.response,
        headers: { 'Idempotent-Replayed': 'true' },
        executed: false,
      };
    }

    const result = route();
    // A server error releases the key, so the same request can run again.
    if (result.status >= 500) this.records.delete(key);
    else this.records.set(key, { path, body: hash, status: result.status, response: result.body, at: now });
    return { ...result, headers: {}, executed: true };
  }
}
