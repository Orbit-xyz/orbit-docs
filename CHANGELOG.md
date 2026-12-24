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

### Fixed

- The customer portal docs described a route the backend had removed. They now cover plan changes, payment retries and open vaults.
- Text contrast, scrollable code blocks and the GitHub link now meet WCAG AA.
- Three contract entrypoints were missing from the contract overview.
