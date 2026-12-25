import { Asset, Networks } from '@stellar/stellar-sdk';
import { approve, createVault, fundedAccount, pullFunds } from './orbit.ts';

// Test XLM stands in for USDC, so no trustline is needed. Both have 7 decimals.
const TOKEN = Asset.native().contractId(Networks.TESTNET);
const AMOUNT = 290_000_000n; // 29 tokens
const INTERVAL = 2_592_000n; // 30 days
const CYCLES = 3n;

const link = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;

console.log('Funding two throwaway accounts...');
const [subscriber, merchant] = await Promise.all([fundedAccount(), fundedAccount()]);
console.log(`Subscriber: ${subscriber.publicKey()}`);
console.log(`Merchant:   ${merchant.publicKey()}`);

console.log(`Approved:   ${link(await approve(subscriber, TOKEN, AMOUNT * CYCLES, 100))}`);
console.log(`Vault:      ${link(await createVault(subscriber, merchant.publicKey(), TOKEN, AMOUNT, INTERVAL))}`);
console.log(`First pull: ${link(await pullFunds(merchant, subscriber.publicKey()))}`);
