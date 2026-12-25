# Create a vault and pull once

The whole subscription flow on Stellar Testnet in one script: approve a token, create a vault, and collect the first payment.

## Run it

Needs Node.js 22.18 or newer. You do not need a wallet or any keys.

```bash
npm install
npm start
```

It creates two throwaway accounts with Friendbot and prints a link to each transaction.

## How it works

1. **Approve.** The subscriber lets the Orbit contract spend up to three payments, for about 100 days. This caps what Orbit can ever take.
2. **Create the vault.** The subscriber signs the terms: 29 tokens every 30 days to this merchant. No tokens move.
3. **Pull.** The merchant signs `pull_funds`, and 29 tokens go straight from the subscriber to the merchant. The first pull is allowed right away; another one fails until 30 days have passed.

The calls are in `orbit.ts`, and `index.ts` runs them in order. Test XLM stands in for USDC, so no trustline is needed.

In a real app the subscriber signs in their own wallet, and the merchant's key stays on a server. Never put a secret key in a browser or in Git.

## Test it

```bash
npm run test:testnet   # runs the flow on testnet and checks the balances
```
