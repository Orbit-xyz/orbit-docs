import { type Delivery, createApp } from './app.ts';
import { type Access, createBillingHandler } from './billing.ts';

const { ORBIT_WEBHOOK_SECRET: secret, ORBIT_API_KEY: apiKey, ORBIT_API_URL: apiUrl = 'http://localhost:3001' } = process.env;
if (!secret) {
  console.error('Set ORBIT_WEBHOOK_SECRET to the signing secret of your webhook endpoint.');
  process.exit(1);
}

// With an API key, keep track of who has access. Replace the Map with your database.
const updateAccess =
  apiKey &&
  createBillingHandler({
    apiUrl,
    apiKey,
    store: new Map<string, Access>(),
    onChange: (change) => console.log('access changed', change),
  });

const port = Number(process.env.PORT) || 4000;
createApp(secret, async (delivery: Delivery) => {
  // Add your own logic here. Answer within 6 seconds, or Orbit counts it as a failure.
  console.log(delivery.event, delivery.id, delivery.payload);
  if (updateAccess) await updateAccess(delivery);
}).listen(port, () => console.log(`Listening on http://localhost:${port}/webhooks/orbit`));
