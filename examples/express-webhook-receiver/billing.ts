import type { Delivery } from './app.ts';

/** `payment_problem` keeps the customer's access, and shows them how to pay. */
export type Access = 'full' | 'payment_problem' | 'none';

const ACCESS: Record<string, Access> = {
  active: 'full',
  cancelling: 'full',
  past_due: 'payment_problem',
};

/** Any other status, such as `pending_vault` or `cancelled`, gives no access. */
export const accessFor = (status: string): Access => ACCESS[status] ?? 'none';

export interface AccessChange {
  subscriptionId: string;
  access: Access;
  /** Where the customer can pay. Only set for `payment_problem`. */
  recoveryUrl?: string;
}

export interface BillingOptions {
  apiUrl: string;
  apiKey: string;
  /** Your own storage: a column on your customers table is enough. */
  store: {
    get(subscriptionId: string): Promise<Access | undefined> | Access | undefined;
    set(subscriptionId: string, access: Access): unknown;
  };
  /** Called when the access changes. Send your email from here. */
  onChange(change: AccessChange): Promise<void> | void;
}

/**
 * Events can arrive late, twice or in the wrong order. So an event only says which
 * subscription to look at, and the API says what its status is now.
 */
export function createBillingHandler({ apiUrl, apiKey, store, onChange }: BillingOptions) {
  const request = (path: string, method = 'GET') =>
    fetch(`${apiUrl}${path}`, { method, headers: { Authorization: `Bearer ${apiKey}` } });

  async function readStatus(subscriptionId: string): Promise<string> {
    const response = await request(`/subscriptions/${subscriptionId}/timeline`);
    if (response.status === 404) return 'cancelled';
    // Throwing makes the receiver answer 500, so Orbit sends the event again.
    if (!response.ok) throw new Error(`Could not read ${subscriptionId}: HTTP ${response.status}`);
    return ((await response.json()) as { subscription: { status: string } }).subscription.status;
  }

  async function createRecoveryUrl(subscriptionId: string): Promise<string> {
    const response = await request(`/subscriptions/${subscriptionId}/recovery-link`, 'POST');
    if (!response.ok) throw new Error(`Could not create a recovery link: HTTP ${response.status}`);
    return ((await response.json()) as { recovery_url: string }).recovery_url;
  }

  return async ({ payload }: Delivery): Promise<void> => {
    const event = payload as { subscription_id?: unknown; recovery_url?: unknown };
    if (typeof event.subscription_id !== 'string') return;
    const subscriptionId = event.subscription_id;

    const access = accessFor(await readStatus(subscriptionId));
    if ((await store.get(subscriptionId)) === access) return;

    const change: AccessChange = { subscriptionId, access };
    if (access === 'payment_problem') {
      change.recoveryUrl =
        typeof event.recovery_url === 'string' ? event.recovery_url : await createRecoveryUrl(subscriptionId);
    }
    // Save last: if the email fails, the retry sends it.
    await onChange(change);
    await store.set(subscriptionId, access);
  };
}
