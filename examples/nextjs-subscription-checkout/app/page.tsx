import { type Plan, getPlan } from '../lib/subscribe.ts';
import { Checkout } from './checkout.tsx';

// Read the plan on each visit, so the price shown is the price signed.
export const dynamic = 'force-dynamic';

export default async function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_ORBIT_API_URL;
  const planId = process.env.ORBIT_PLAN_ID;
  if (!apiUrl || !planId) {
    return (
      <main>
        <h1>Almost there</h1>
        <p>Set NEXT_PUBLIC_ORBIT_API_URL and ORBIT_PLAN_ID in .env.local, then restart.</p>
      </main>
    );
  }

  let plan: Plan;
  try {
    plan = await getPlan(apiUrl, planId);
  } catch (error) {
    console.error('Could not load the plan:', error);
    return (
      <main>
        <h1>Checkout is unavailable</h1>
        <p>We could not load this plan. Please try again soon.</p>
      </main>
    );
  }
  return (
    <main>
      <h1>{plan.name}</h1>
      <p>
        {plan.usdc_amount / 10_000_000} every {plan.interval_seconds / 86_400} days, paid to {plan.merchants.name}
      </p>
      <Checkout apiUrl={apiUrl} plan={plan} />
    </main>
  );
}
