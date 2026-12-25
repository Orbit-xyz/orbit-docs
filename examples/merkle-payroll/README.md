# Merkle payroll proofs

Turns a payroll CSV into one Merkle root and a proof for each recipient. The sender publishes only the root, and each recipient claims their own payment.

**Preview.** The Merkle payroll functions are in the Orbit contract source but not in the testnet deployment, so this example stops before sending a transaction.

## Run it

Needs Node.js 22.18 or newer.

```bash
npm install
npm start -- build payroll.csv
npm start -- claim proofs.json GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5
```

`build` prints the `merkle_root` and `total_amount` for `create_merkle_payroll`, and writes every proof to `proofs.json`. `claim` checks one recipient's proof and prints the arguments for `claim_merkle_payroll`.

## The CSV

```csv
recipient,amount_raw
GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5,425000000
```

Amounts are in raw units: 42.5 USDC is `425000000`. The same recipient can appear twice with different amounts, but not with the same amount, because the contract pays each leaf once.

## Keep the proofs

The contract stores only the root. If `proofs.json` is lost, rebuild it from the same CSV with the rows in the same order. The file lists who is paid and how much, so send each recipient only their own proof.

## Test it

```bash
npm test
```

The tests compare the root and proofs with values made by the contract's own hashing code.
