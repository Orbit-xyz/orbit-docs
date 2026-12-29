# Changelog

Notable changes to the documentation site, newest first, grouped by week. Add an entry in the same pull request as the change.

## Week of 2026-12-28

### Added

- Contract pages for [limits and setup fees](https://orbit-docs-eta.vercel.app/contracts/vault-options), [vault controls](https://orbit-docs-eta.vercel.app/contracts/vault-controls), [signed vaults](https://orbit-docs-eta.vercel.app/contracts/signed-vaults), [swap vaults](https://orbit-docs-eta.vercel.app/contracts/swap-vaults), [basket vaults](https://orbit-docs-eta.vercel.app/contracts/basket-vaults), [loyalty staking](https://orbit-docs-eta.vercel.app/contracts/loyalty-staking), [Merkle rewards](https://orbit-docs-eta.vercel.app/contracts/merkle-rewards), [protocol admin](https://orbit-docs-eta.vercel.app/contracts/protocol-admin) and [yield strategy](https://orbit-docs-eta.vercel.app/contracts/yield).
- 40 contract events, which the event decoder now also names.
- API pages for [usage](https://orbit-docs-eta.vercel.app/api-reference/usage), [invoices](https://orbit-docs-eta.vercel.app/api-reference/invoices), the [relayer](https://orbit-docs-eta.vercel.app/api-reference/relayer), [rates and RPC](https://orbit-docs-eta.vercel.app/api-reference/rates-and-rpc), [price changes](https://orbit-docs-eta.vercel.app/subscriptions/price-changes) and [managing a subscription](https://orbit-docs-eta.vercel.app/subscriptions/manage-subscriptions). The OpenAPI file now covers 185 of 192 routes. The other seven are organizations (#71).
- Pages for [plan migrations](https://orbit-docs-eta.vercel.app/subscriptions/plan-migrations), [gift passes](https://orbit-docs-eta.vercel.app/subscriptions/gift-passes), [cancellation surveys](https://orbit-docs-eta.vercel.app/subscriptions/cancellation-surveys), [custom domains](https://orbit-docs-eta.vercel.app/checkout/custom-domains), [paying on a phone](https://orbit-docs-eta.vercel.app/checkout/phone-handover), [payroll records](https://orbit-docs-eta.vercel.app/payroll/records-and-contacts), [merchant sign-in](https://orbit-docs-eta.vercel.app/api-reference/wallet-sign-in), [merchant profile](https://orbit-docs-eta.vercel.app/api-reference/merchant-profile), [notifications](https://orbit-docs-eta.vercel.app/api-reference/notifications), [multi-signature](https://orbit-docs-eta.vercel.app/api-reference/multisig), [credentials](https://orbit-docs-eta.vercel.app/api-reference/credentials), [Stripe and Shopify](https://orbit-docs-eta.vercel.app/api-reference/integrations), [compliance](https://orbit-docs-eta.vercel.app/api-reference/compliance) and [health and snapshots](https://orbit-docs-eta.vercel.app/operations/health-and-snapshots).
- Guides: [build a SaaS subscription](https://orbit-docs-eta.vercel.app/guides/saas-subscription), [handle failed payments](https://orbit-docs-eta.vercel.app/guides/failed-payments), [migrate from Stripe Billing](https://orbit-docs-eta.vercel.app/guides/migrate-from-stripe) and a [security checklist](https://orbit-docs-eta.vercel.app/guides/security-checklist). Also a [glossary](https://orbit-docs-eta.vercel.app/concepts/glossary).
- The Express webhook example keeps track of who has access, in `billing.ts`.
- How dunning relates to the vault's `payment_status` (#39), and the names of the on-chain split errors (#40).

### Fixed

- The arguments of `record_failed_pull` were in the wrong order, and a failed `pull_funds` was said to save the defaulted status. It does not.
- The trust model left `batch_disburse_delegated` out of the functions a pause stops.
- Setup notes from running the API at the pinned commit: update the Stellar SDK, use `schema.sql` and not `migrate:up`, and add two missing columns before using the merchant profile.
- The invoice check returns `500` for every invoice that exists. Its page described a response it never sends.
- `/trigger-pull` does not work with the shared testnet contract, and the RPC proxy needs `params`. The pages did not say so.
- The payload of `subscription.price_change_authorized` was listed with a `plan_id` it does not have, and the OpenAPI subscription status had no `cancelling`.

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
- [Webhooks](https://orbit-docs-eta.vercel.app/api-reference/webhooks) rewritten from the shipped code: real event names, delivery and retry rules, dead letters, backfill and alert channels (#35).
- [Dunning](https://orbit-docs-eta.vercel.app/subscriptions/dunning) page (#39).
- [Payout splits](https://orbit-docs-eta.vercel.app/payroll/payout-splits) and [payroll streams](https://orbit-docs-eta.vercel.app/payroll/payroll-streams) pages (#40).
- [Analytics and reports](https://orbit-docs-eta.vercel.app/api-reference/analytics) page, with the transaction export (#41).
- [Multi-sig payroll](https://orbit-docs-eta.vercel.app/payroll/multisig-payroll) guide and the [payroll proposals](https://orbit-docs-eta.vercel.app/contracts/payroll-proposals) contract page (#46).
- Merkle payroll [guide](https://orbit-docs-eta.vercel.app/payroll/merkle-payroll) with claims and reclaims, plus the [Merkle payroll](https://orbit-docs-eta.vercel.app/contracts/merkle-payroll) and [payroll escrow](https://orbit-docs-eta.vercel.app/contracts/payroll-escrow) contract pages (#47).
- [Disputes and escrow](https://orbit-docs-eta.vercel.app/concepts/disputes-and-escrow) and the [pull escrow](https://orbit-docs-eta.vercel.app/contracts/pull-escrow) contract page (#48).
- Contract pages for [streams](https://orbit-docs-eta.vercel.app/contracts/streams), [milestone escrow](https://orbit-docs-eta.vercel.app/contracts/milestone-escrow), [milestone projects](https://orbit-docs-eta.vercel.app/contracts/milestone-projects) and [bounties](https://orbit-docs-eta.vercel.app/contracts/bounties).
- 32 API routes in the OpenAPI spec, and 28 contract events, which the event decoder now also names.

### Fixed

- The trust model said Orbit has no admin and never holds funds. That is only true for the testnet deployment. The page now covers both versions.
- Calling `create_vault` twice replaces the vault on testnet, but fails with `Vault already exists` on `main`. The docs described only the first.
- The overview said a pause stops every function that moves funds. It stops five.
- The diagram on the free trials page showed as code instead of a drawing.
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
