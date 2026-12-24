# Contributing to Orbit Docs

Thanks for helping improve Orbit's developer documentation. This repository contains the Fumadocs/Next.js documentation site; the protocol implementation lives in [Orbit-xyz/Orbit](https://github.com/Orbit-xyz/Orbit).

## Local setup

Use Node.js 22.18 or later and npm. From the repository root, install the locked dependencies and start the development server:

```bash
npm ci
npm run dev
```

The site is available at [http://localhost:3000](http://localhost:3000).

## Where documentation lives

- `content/docs/` contains the documentation pages as MDX files.
- `content/docs/<section>/` contains pages grouped into a section, such as `contracts/` or `api-reference/`.
- `content/docs/meta.json` controls the top-level sidebar title, section headings, and page order.
- A section's own `meta.json` controls the order of pages within that section. The `...` entries in a parent metadata file include the pages from a nested section.
- `components/mdx.tsx` maps the documentation's Mintlify-style MDX components to Fumadocs components.

When adding a page, create its `.mdx` file in the appropriate directory and add its slug to that directory's `meta.json` when an explicit sidebar position is needed. Keep links between pages relative to the documentation routes (for example, `/contracts/overview`).

## MDX components

The shared component map in `components/mdx.tsx` includes:

- Callouts: `<Note>`, `<Info>`, `<Tip>`, `<Warning>`, and `<Check>`
- Navigation and layout: `<AccordionGroup>`, `<Accordion>`, `<Columns>`, and `<Card>`
- Guided content: `<Steps>`, `<Step>`, `<Tabs>`, and `<Tab>`
- API reference: `<ParamField>` and `<Endpoint>`
- Diagrams: `<Mermaid>`

Standard Fumadocs MDX components are also available. Prefer these shared components so pages remain visually consistent.

## Writing style rules

Follow these conventions across every page and code sample:

- **Raw token integer units:** Express token amounts as integers in the token's smallest precision (USDC on Stellar uses 7 decimals, so `29 USDC` = `290000000`). Never pass floats to contract examples.
- **Testnet target:** Code samples must run against Stellar Testnet contract `CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG` (`Test SDF Network ; September 2015`).
- **Feature status labels:** Mark anything not yet live on the public contract or API as **preview** or **planned**.
- **Protocol conventions:** Durations are in seconds using ledger time (`env.ledger().timestamp()`), addresses are Stellar strkeys (`G...` accounts, `C...` contracts), and confirmed ledger transactions are the sole source of truth for payment fulfillment.
- **Frontmatter & brand:** Include `title` and `description` in every `.mdx` page's frontmatter and keep custom UI/diagrams consistent with Orbit's monochrome palette (`#000000`, `#FFFFFF`, `#2C2C2C`).

## Keeping OpenAPI and contract docs in sync with `Orbit-xyz/Orbit`

The protocol code lives in [Orbit-xyz/Orbit](https://github.com/Orbit-xyz/Orbit). When changes ship upstream:

- **Soroban contract (`content/docs/contracts/`):** Check `contracts/soroban/src/lib.rs`, `apps/backend/abi/orbit_soroban.abi.json`, and `packages/contract-sdk/` in `Orbit-xyz/Orbit` (where `npm run inspect-contract` and `npm run generate:contract-sdk` inspect/regenerate the ABI and typed client). Update affected reference pages, `errors.mdx`, `events.mdx`, and `meta.json`.
- **Merchant API (`public/openapi.yaml` & `content/docs/api-reference/`):** Check `apps/backend/index.js` and the route modules under `apps/backend/`. Update `public/openapi.yaml` first so request/response schemas and errors stay accurate, then update the matching `.mdx` pages and `meta.json`.
- **Widget, SDK & roadmap:** Keep `content/docs/checkout/` aligned with `packages/checkout-widget/` and `apps/frontend/`, document `@orbit/contract-sdk` changes, and move shipped items out of `Next` in `content/docs/roadmap.mdx`.
- Link the upstream `Orbit-xyz/Orbit` PR or commit hash in your sync PR description.

### Coverage checks

`npm run check:contracts` compares `content/docs/contracts/` with the ABI in `data/orbit_soroban.abi.json`. Results are shown on the [coverage page](https://orbit-docs-eta.vercel.app/contracts/coverage).

- List every function a contract page documents under `entrypoints` in its frontmatter, and include its full `pub fn` signature in a `rust` code block.
- The check fails when a page documents a function that is not in the ABI, or shows a signature that does not match it. Functions without a page do not fail the check.

`npm run check:api` does the same for the Merchant API. It compares `public/openapi.yaml` and every `<Endpoint>` tag with the backend routes in `data/orbit-backend-routes.json`, and fails when the docs describe a route the backend does not serve. The GraphQL endpoint is not included.

Do not edit the files in `data/` by hand. To move to a newer version of Orbit, check out the commit you want in a local clone, run `npm run sync:upstream -- <path to the clone>`, then fix any pages the checks report.

### Samples that run on testnet

The TypeScript samples for `create_vault`, `pull_funds` and `batch_disburse` live in `examples/snippets/`. The pages load them with `<include>`, so edit the `.ts` file, not the page. Run `npm run test:testnet` after a change. It creates throwaway accounts, so you do not need a key.

`npm run test:quickstart` runs every `bash` block on the quickstart page in order. If a block is meant to fail, end it with `# Error: ... <expected text>`.

Both run weekly in [GitHub Actions](https://github.com/Orbit-xyz/orbit-docs/actions/workflows/testnet.yml), which a maintainer can also start by hand.

## Checks before opening a pull request

Run these checks from the repository root. The browser tests need the build, and a one-time `npx playwright install chromium`:

```bash
npm run types:check
npm run test:coverage
npm run check:contracts
npm run check:api
npm run lint:openapi
npm run lint:spelling
npm run build
npm run test:e2e
```

The type check generates the Next.js route types and runs TypeScript validation. The production build compiles the site and its MDX pages. The GitHub Actions workflow runs these checks for pull requests and pushes to `main`.

## Labels

- `difficulty: easy`, `difficulty: medium` and `difficulty: hard` show how much context an issue needs. Start with `good first issue`.
- `area: ...` shows which part of the docs or site it touches.
- `type: code` marks work on scripts, tests, components or examples. `type: content` marks writing.

Comment on an issue before you start, so two people do not work on the same one.

## Pull requests

- Keep changes focused and explain the documentation problem they solve.
- Update the relevant `meta.json` when adding or moving pages.
- Include screenshots when a change affects the rendered UI.
- Confirm that links, code samples, and API details match the current implementation.
- Add an entry to `CHANGELOG.md` for changes readers or contributors will notice.

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report samples that could lose funds or leak keys privately, as described in [SECURITY.md](SECURITY.md).
