# Changelog

Notable changes to the documentation site, newest first, grouped by week. Add an entry in the same pull request as the change.

## Week of 2026-12-21

### Added

- Drift checks in CI that compare the contract pages with the contract ABI, and the API docs with the backend routes. Results are on the [contract coverage](https://orbit-docs-eta.vercel.app/contracts/coverage) and [API coverage](https://orbit-docs-eta.vercel.app/api-reference/coverage) pages.
- `npm run sync:upstream`, which updates the pinned ABI and route list from a clone of `Orbit-xyz/Orbit`.
- Browser and accessibility tests in CI, and a weekly external link check.
- [Contract SDK](https://orbit-docs-eta.vercel.app/contracts/sdk) page.
- [Customer portal](https://orbit-docs-eta.vercel.app/subscriptions/customer-portal) page (#59).
- [Free trials and grace periods](https://orbit-docs-eta.vercel.app/subscriptions/free-trials-and-grace-periods) and [metered billing](https://orbit-docs-eta.vercel.app/subscriptions/metered-billing) pages (#57).
- [Coupons](https://orbit-docs-eta.vercel.app/api-reference/coupons) API page (#58).
- Code of conduct, security policy, code owners and a tooling issue template.
- A weekly run of the contract page samples and the whole quickstart on testnet.
- A weekly comparison of the docs with the latest Orbit.
- Project status in the README, with live coverage numbers.
- Interactive tools: [error decoder](https://orbit-docs-eta.vercel.app/contracts/errors), [event decoder](https://orbit-docs-eta.vercel.app/contracts/events), [`create_vault` on testnet and vault cost estimate](https://orbit-docs-eta.vercel.app/contracts/create-vault), [idempotency simulator](https://orbit-docs-eta.vercel.app/api-reference/idempotency) and [payment link builder](https://orbit-docs-eta.vercel.app/api-reference/payment-links).
- [Runnable examples](https://orbit-docs-eta.vercel.app/examples): an Express webhook receiver, a payroll CSV payout and a Python API client.
- More tools: [webhook signature verifier](https://orbit-docs-eta.vercel.app/api-reference/webhooks), [billing schedule simulator](https://orbit-docs-eta.vercel.app/subscriptions/billing-cycles) and [Merkle proof generator](https://orbit-docs-eta.vercel.app/payroll/merkle-payroll).
- More runnable examples: create a vault with Node.js, a Next.js subscription checkout and Merkle payroll proofs.
- The date of the last testnet run next to each tested sample.
- Contract error codes `321` to `326`.
- OpenAPI linting, spell check, Lighthouse budgets and an 80% test coverage floor in CI.

### Fixed

- Every page downloaded the code of every interactive tool. Pages now load only the tools they show, which cuts about 150 KB of script.
- Text no longer jumps on phones when the web font loads late.
- The [subscription page](https://orbit-docs-eta.vercel.app/api-reference/create-subscription) described a request that the backend now refuses. It covers the wallet challenge, `vault_tx_hash` and every error.
- The webhook page showed the wrong signature format.
- The roadmap listed shipped features as planned, and features missing from the testnet deployment as shipped.
- The `batch_disburse` TypeScript sample failed on testnet because its struct keys were not in alphabetical order.
- The quickstart, introduction and payroll commands used an approval expiry ledger that has already passed.
- The refund and cancel examples used `--expiration_ledger`, which the token contract does not accept. It is `--live_until_ledger`.
- The error pages said callers receive the contract's panic messages. They now give the errors callers really see, including the codes for a missing allowance and a low balance.
- The allowance guide did not say that an approval lasts about 180 days at most.
- The customer portal docs described a route the backend had removed. They now cover plan changes, payment retries and open vaults.
- Text contrast, scrollable code blocks and the GitHub link now meet WCAG AA.
- Three contract entrypoints were missing from the contract overview.
