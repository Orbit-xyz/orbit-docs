# Orbit Docs

> Developer documentation for Orbit: non-custodial pull payments and atomic batch payroll on Stellar Soroban.

[![Fumadocs](https://img.shields.io/badge/built%20with-Fumadocs-000000?style=flat-square)](https://fumadocs.dev)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=nextdotjs)](package.json)
[![Vercel](https://img.shields.io/badge/deployed%20on-Vercel-000000?style=flat-square&logo=vercel)](https://vercel.com)
[![Stellar](https://img.shields.io/badge/Stellar-Soroban-7B68EE?style=flat-square&logo=stellar)](https://stellar.org)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-6BA539?style=flat-square&logo=openapiinitiative&logoColor=white)](public/openapi.yaml)

This repo holds the documentation site. The protocol code lives in [Orbit-xyz/Orbit](https://github.com/Orbit-xyz/Orbit).

---

## Project status

[![Contract functions documented](https://img.shields.io/endpoint?url=https%3A%2F%2Forbit-docs-eta.vercel.app%2Fbadges%2Fcontract-coverage.json&style=flat-square)](https://orbit-docs-eta.vercel.app/contracts/coverage)
[![API routes documented](https://img.shields.io/endpoint?url=https%3A%2F%2Forbit-docs-eta.vercel.app%2Fbadges%2Fapi-coverage.json&style=flat-square)](https://orbit-docs-eta.vercel.app/api-reference/coverage)
[![Docs checks](https://img.shields.io/github/actions/workflow/status/Orbit-xyz/orbit-docs/ci.yml?branch=main&style=flat-square&label=docs%20checks)](https://github.com/Orbit-xyz/orbit-docs/actions/workflows/ci.yml)
[![Testnet samples](https://img.shields.io/github/actions/workflow/status/Orbit-xyz/orbit-docs/testnet.yml?branch=main&style=flat-square&label=testnet%20samples)](https://github.com/Orbit-xyz/orbit-docs/actions/workflows/testnet.yml)

The coverage numbers come from the live site and change with every deploy. The coverage pages list what is still missing, which is a good place to find something to work on.

## Structure

```
content/docs/             # all pages (MDX)
  index.mdx               # introduction (served at /)
  quickstart.mdx, testnet.mdx, roadmap.mdx
  concepts/               # allowance vaults, trust model
  checkout/               # hosted checkout, widget
  subscriptions/          # plans, billing cycles
  payroll/                # batch payroll
  contracts/              # OrbitContract entrypoint reference
  api-reference/          # Merchant API endpoints, errors, webhooks
  meta.json               # sidebar order and section headers
components/mdx.tsx        # Note, Warning, Steps, Tabs, Cards, ParamField, Endpoint...
components/mermaid.tsx    # client-side Mermaid diagrams (theme-aware)
lib/                      # source loader, nav config, docs checks
scripts/                  # command-line checks run in CI
data/                     # contract ABI and backend routes pinned from Orbit-xyz/Orbit
e2e/                      # Playwright browser and accessibility tests
examples/                 # runnable projects, each with its own README
examples/snippets/        # samples shown on the contract pages, run on testnet
public/openapi.yaml       # Merchant API spec
```

Pages use Mintlify-style components (`<Note>`, `<AccordionGroup>`, `<Steps>`, `<Tabs>`, `<Columns>`, `<ParamField>`), mapped onto Fumadocs in `components/mdx.tsx`.

## Develop

```bash
npm install
npm run dev           # http://localhost:3000
npm run types:check   # generated routes and TypeScript validation
npm test              # unit tests and docs link/frontmatter checks
npm run check:contracts  # contract pages against the pinned ABI
npm run check:api        # OpenAPI spec against the pinned backend routes
npm run test:e2e         # browser and accessibility tests (after a build)
npm run test:lighthouse  # Lighthouse budgets (after a build, needs Chrome)
npm run lint:openapi     # OpenAPI 3.1 rules
npm run lint:spelling    # spelling; add project terms to cspell-words.txt
npm run test:testnet     # contract page samples, run on testnet
npm run test:quickstart  # every quickstart command, run on testnet (needs the Stellar CLI)
npm run check:links      # external links
npm run build         # production build, validates every docs page
```

Search (`Ctrl K`), `llms.txt`, `llms-full.txt` and per-page Markdown (`/<page>.md`) are built in.

Pull requests and pushes to `main` run these checks on Node.js 22 using `npm ci` in [GitHub Actions](.github/workflows/ci.yml). Fix failing type generation, TypeScript, tests, or MDX compilation before merging.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, documentation structure, MDX components, and the checks required before opening a pull request.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report samples that could lose funds or leak keys through the [security policy](SECURITY.md), not a public issue. Recent changes are in the [changelog](CHANGELOG.md).

## License

This project is licensed under the [MIT License](LICENSE), matching the license used by [Orbit-xyz/Orbit](https://github.com/Orbit-xyz/Orbit).

## Deploy

Live at **[orbit-docs-eta.vercel.app](https://orbit-docs-eta.vercel.app)**. Deployed on Vercel as its own project, and every push to `main` redeploys.

## Writing rules

- Token amounts are raw integer units (USDC has 7 decimals, `290000000` = 29 USDC).
- Every code sample must run against testnet contract `CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG`.
- Mark anything not yet live as **preview** or **planned**.
- Monochrome brand: `#000000`, `#FFFFFF`, `#2C2C2C`.

---

MIT. Orbit Contributors.
