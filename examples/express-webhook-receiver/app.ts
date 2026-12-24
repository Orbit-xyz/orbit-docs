import express from 'express';
import { verifySignature } from './verify.ts';

export interface Delivery {
  id: string;
  event: string;
  payload: unknown;
}

/**
 * `handle` runs once per delivery ID. Orbit retries a delivery that does not get a 2xx answer,
 * with the same ID, so a repeat is answered with 200 and not handled again.
 */
export function createApp(secret: string, handle: (delivery: Delivery) => Promise<void> | void) {
  const app = express();
  // Use a database table with a unique key in production. Memory is lost on restart.
  const seen = new Set<string>();

  app.post('/webhooks/orbit', express.raw({ type: 'application/json' }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !verifySignature(req.get('X-Orbit-Signature'), req.body, secret)) {
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }
    const id = req.get('X-Orbit-Delivery');
    if (!id) {
      res.status(400).json({ error: 'Missing X-Orbit-Delivery' });
      return;
    }
    if (seen.has(id)) {
      res.json({ received: true, duplicate: true });
      return;
    }

    seen.add(id);
    try {
      await handle({ id, event: req.get('X-Orbit-Event') ?? 'unknown', payload: JSON.parse(req.body.toString('utf8')) });
      res.json({ received: true });
    } catch (error) {
      // Forget the ID, so that the retry is handled.
      seen.delete(id);
      console.error(`Delivery ${id} failed:`, error);
      res.status(500).json({ error: 'Could not handle the delivery' });
    }
  });

  return app;
}
