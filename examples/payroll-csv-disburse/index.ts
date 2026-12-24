import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Asset, Keypair, Networks } from '@stellar/stellar-sdk';
import { formatUnits, parsePayroll, total } from './csv.ts';
import { disburse, dryRun } from './disburse.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { send: { type: 'boolean', default: false } },
});

try {
  const [file] = positionals;
  const secret = process.env.TREASURY_SECRET;
  if (!file || !secret) throw new Error('Usage: TREASURY_SECRET=S... npm start -- payroll.csv [--send]');

  const treasury = Keypair.fromSecret(secret);
  // Native XLM by default. Set TOKEN to the contract ID of another asset, such as USDC.
  const token = process.env.TOKEN ?? Asset.native().contractId(Networks.TESTNET);
  const splits = parsePayroll(readFileSync(file, 'utf8'));

  for (const { recipient, amount } of splits) console.log(`${recipient}  ${formatUnits(amount)}`);
  console.log(`Total: ${formatUnits(total(splits))} to ${splits.length} recipients`);

  if (values.send) {
    const { approval, payout } = await disburse(treasury, token, splits);
    console.log(`Approved: https://stellar.expert/explorer/testnet/tx/${approval}`);
    console.log(`Paid:     https://stellar.expert/explorer/testnet/tx/${payout}`);
  } else {
    await dryRun(treasury.publicKey(), token, splits);
    console.log('Dry run passed. Nothing was sent. Add --send to pay.');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
