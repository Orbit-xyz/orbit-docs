import { createApp } from './app.ts';

const secret = process.env.ORBIT_WEBHOOK_SECRET;
if (!secret) {
  console.error('Set ORBIT_WEBHOOK_SECRET to the signing secret of your webhook endpoint.');
  process.exit(1);
}

const port = Number(process.env.PORT) || 4000;
createApp(secret, ({ id, event, payload }) => {
  // Replace this with your own logic. Answer within 6 seconds, or Orbit counts it as a failure.
  console.log(event, id, payload);
}).listen(port, () => console.log(`Listening on http://localhost:${port}/webhooks/orbit`));
