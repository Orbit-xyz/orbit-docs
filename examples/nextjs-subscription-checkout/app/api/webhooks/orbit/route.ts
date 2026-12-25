import { verifySignature } from '../../../../lib/verify.ts';

// Use a database table with a unique key in production. Memory is lost on restart,
// and is not shared between server instances.
const seen = new Set<string>();

async function handle(event: string, payload: unknown) {
  // Give or remove access here. Confirm the transaction on the ledger before you ship something valuable.
  console.log(event, payload);
}

export async function POST(request: Request) {
  // Read the raw bytes. Parsing the JSON first would break the signature.
  const body = Buffer.from(await request.arrayBuffer());
  const secret = process.env.ORBIT_WEBHOOK_SECRET ?? '';
  if (!verifySignature(request.headers.get('X-Orbit-Signature') ?? undefined, body, secret)) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }
  const id = request.headers.get('X-Orbit-Delivery');
  if (!id) return Response.json({ error: 'Missing X-Orbit-Delivery' }, { status: 400 });
  // Orbit retries with the same ID until it gets a 2xx answer.
  if (seen.has(id)) return Response.json({ received: true, duplicate: true });

  seen.add(id);
  try {
    await handle(request.headers.get('X-Orbit-Event') ?? 'unknown', JSON.parse(body.toString('utf8')));
    return Response.json({ received: true });
  } catch (error) {
    // Forget the ID, so that the retry is handled.
    seen.delete(id);
    console.error(`Delivery ${id} failed:`, error);
    return Response.json({ error: 'Could not handle the delivery' }, { status: 500 });
  }
}
