# Express webhook receiver

Receives Orbit webhooks, checks the signature, and handles each delivery once.

## Run it

Needs Node.js 22.18 or newer.

```bash
npm install
ORBIT_WEBHOOK_SECRET=whsec_... npm start
```

Register `https://<your host>/webhooks/orbit` as a webhook endpoint in Orbit, and use its signing secret.

Also set `ORBIT_API_KEY`, and `ORBIT_API_URL` if your API is not on `http://localhost:3001`, to keep track of who has access.

## How it works

- `verify.ts` checks `X-Orbit-Signature`, which looks like `t=<unix seconds>,n=<uuid>,v1=<hex>`. The signature is an HMAC-SHA256 of `<t>.<n>.<raw body>`. Deliveries more than 5 minutes old are refused.
- `app.ts` reads the raw body, because parsing the JSON first would change the bytes and break the signature.
- Orbit retries a delivery that does not get a 2xx answer, up to 5 attempts, with the same `X-Orbit-Delivery` ID. The receiver answers repeats with `200` and does not handle them again. If your code throws, it answers `500` and the next retry is handled.

- `billing.ts` turns events into access: `full`, `payment_problem` or `none`. An event only says which subscription to look at. The status comes from the API, so late or repeated events do no harm.

The list of handled IDs is in memory. Use a database table with a unique key in production.

A webhook is a notification. Before you ship something valuable, confirm the transaction on the ledger.

## Test it

```bash
npm test
```

The tests include a signature made by Orbit's own signing code.
