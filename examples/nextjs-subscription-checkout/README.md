# Next.js subscription checkout

A page that sells one Orbit plan: the customer connects Freighter, signs, and is subscribed. A webhook route tells your app about it.

It signs the handshake itself instead of using the `<OrbitCheckout />` widget, which is not on npm yet.

## Run it

Needs Node.js 22.18 or newer, a running [Orbit backend](https://github.com/Orbit-xyz/Orbit) with a plan, and [Freighter](https://www.freighter.app) set to Testnet.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

The token must be the one your backend expects. `NEXT_PUBLIC_TOKEN_CONTRACT_ID` defaults to native test XLM, which needs no trustline.

## How it works

1. `app/page.tsx` loads the plan on the server.
2. The customer signs a challenge from `POST /subscriptions/challenge`, which proves they control the wallet. Its sequence number is 0, so it can never be submitted, and the code refuses to sign anything else.
3. They sign `approve` for 12 payments, then `create_vault` with the plan's terms. Approvals last about 170 days at most, so on longer plans the customer has to approve again sooner.
4. The page sends the vault's transaction hash and the signed challenge to `POST /subscriptions`. If that fails, pressing the button again records the same vault and does not create another.
5. Orbit calls `app/api/webhooks/orbit/route.ts`, which checks the signature and handles each delivery once.

Orbit answers `active` when it confirmed the vault on the ledger, or `pending_vault` when it could not yet. It reads the vault with `get_vault`, which the shared testnet deployment does not have, so expect `pending_vault` there.

Give access from the webhook or your own server, never from what the browser says.

## Test it

```bash
npm test               # the API calls and the webhook route
npm run test:testnet   # the on-chain steps, with throwaway accounts
```
