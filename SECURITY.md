# Security policy

## What to report here

This repository holds the documentation site. Report anything in it that could cost a reader funds or expose their keys, for example:

- a code sample that sends the wrong amount, approves more than it says, or pays the wrong address
- a wrong contract address, network passphrase or token address
- instructions that expose a secret key, API key or webhook secret
- missing or wrong signature, nonce or replay checks in a sample
- a vulnerability in the site or its interactive tools

## How to report

Use [private vulnerability reporting](https://github.com/Orbit-xyz/orbit-docs/security/advisories/new). Do not open a public issue or pull request for these problems, because either one would show the problem to everyone before it is fixed.

Include the page URL, the sample or tool, what goes wrong, and how to reproduce it on testnet. Never include a real secret key.

Ordinary mistakes, such as a typo, a broken link or an outdated description, are welcome as [public issues](https://github.com/Orbit-xyz/orbit-docs/issues/new/choose).

## Contract, backend and app

Problems in the Soroban contract, backend, dashboard, checkout widget or SDK belong to [Orbit-xyz/Orbit](https://github.com/Orbit-xyz/Orbit). If you are not sure where a problem belongs, report it privately here.

## Supported version

Only the live site, built from `main`, is supported.
