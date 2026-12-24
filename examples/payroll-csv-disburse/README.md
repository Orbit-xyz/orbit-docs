# Pay a payroll CSV

Reads a CSV of recipients and amounts, and pays everyone in one `batch_disburse` transaction on Stellar Testnet. Either every payment lands or none do.

## Run it

Needs Node.js 22.18 or newer, and a funded testnet account.

```bash
npm install
export TREASURY_SECRET=S...

npm start -- payroll.csv          # dry run: checks everything and sends nothing
npm start -- payroll.csv --send   # approves the total, then pays
```

It pays in test XLM unless you set `TOKEN` to the contract ID of another asset. For USDC, every `G...` recipient needs a trustline, or the whole batch fails.

## The CSV

```csv
recipient,amount
GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5,42.5
```

Amounts are in whole tokens with up to 7 decimals. Bad addresses, bad amounts and repeated recipients are reported together, with their line numbers.

## What the dry run checks

The file, the treasury's balance, and that the approval would succeed. It cannot simulate the payout itself, because that needs the approval to be on the ledger first. With `--send`, the payout is simulated before it is signed.

If the payout fails after the approval, no tokens move. The approval is for the exact total and expires after about a day.

Keep `TREASURY_SECRET` on a server or your own machine. Never put it in a browser or in Git.

## Test it

```bash
npm test               # CSV parsing
npm run test:testnet   # a real payout between throwaway accounts
```
