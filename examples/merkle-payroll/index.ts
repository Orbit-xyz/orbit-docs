import { readFileSync, writeFileSync } from 'node:fs';
import { type MerklePayroll, buildMerklePayroll, parsePayments, verifyClaim } from './merkle.ts';

const [command, file, recipient] = process.argv.slice(2);

try {
  if (command === 'build' && file) {
    const payroll = await buildMerklePayroll(parsePayments(readFileSync(file, 'utf8')));
    writeFileSync('proofs.json', `${JSON.stringify(payroll, null, 2)}\n`);
    console.log(`merkle_root:  ${payroll.root}`);
    console.log(`total_amount: ${payroll.total_amount}`);
    console.log(`Wrote ${payroll.claims.length} proofs to proofs.json`);
  } else if (command === 'claim' && file && recipient) {
    const { root, claims } = JSON.parse(readFileSync(file, 'utf8')) as MerklePayroll;
    const mine = claims.filter((claim) => claim.recipient === recipient);
    if (mine.length === 0) throw new Error(`${recipient} is not in this payroll`);
    for (const claim of mine) {
      if (!(await verifyClaim(root, claim))) throw new Error('The proof does not match the root');
      console.log(JSON.stringify({ recipient, amount: claim.amount, proof: claim.proof }, null, 2));
    }
  } else {
    throw new Error('Usage: npm start -- build payroll.csv\n       npm start -- claim proofs.json G...');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
