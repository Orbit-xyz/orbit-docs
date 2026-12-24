# Python API client

Calls the Orbit Merchant API from Python with an API key, and retries safely with idempotency keys. It has no dependencies, so there is nothing to install.

## Run it

Needs Python 3.10 or newer and a running [Orbit backend](https://orbit-docs-eta.vercel.app/api-reference/overview).

```bash
export ORBIT_API_KEY=orb_test_...
export ORBIT_API_URL=http://localhost:3001   # the default
python3 create_plan.py
```

Run it twice: the second run prints the same plan ID, because both runs use the same `Idempotency-Key`.

## Use it

```python
from orbit_client import OrbitClient

client = OrbitClient("orb_test_...")
plan = client.create_plan("Pro Monthly", 290_000_000, 2_592_000, idempotency_key="create-pro-monthly")
print(client.get_plan(plan["id"]))
```

- `usdc_amount` is in raw units: `290_000_000` is 29 USDC.
- Use one key per operation, and save it with that operation. If you make a new key for each retry, you can create the same thing twice.
- After a network error, a `409`, a `429` or a `5xx`, the client waits and tries again with the same key. It follows `Retry-After` when the API sends it.
- A `POST` without a key is never retried.

## Test it

```bash
python3 -m unittest
```

The tests use a local fake server. They do not need the Orbit backend.
