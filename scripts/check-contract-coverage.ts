/**
 * Checks content/docs/contracts against the pinned contract ABI.
 *
 *   npm run check:contracts                    # summary, exits 1 on drift
 *   npm run check:contracts -- --out coverage  # also writes contract-coverage.{md,json}
 *
 * Undocumented entrypoints are reported but never fail the check.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadCoverage, renderMarkdown } from '../lib/contract-coverage.ts';

const { values } = parseArgs({ options: { out: { type: 'string' } } });
const { report, upstream } = loadCoverage();
const markdown = renderMarkdown(report, upstream);

if (values.out) {
  fs.mkdirSync(values.out, { recursive: true });
  fs.writeFileSync(path.join(values.out, 'contract-coverage.md'), markdown);
  fs.writeFileSync(
    path.join(values.out, 'contract-coverage.json'),
    `${JSON.stringify({ upstream, ...report }, null, 2)}\n`,
  );
}
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

console.log(`Contract coverage: ${report.documented}/${report.total} entrypoints (${report.percent}%)`);
console.log(`ABI: ${upstream.repository}@${upstream.commit.slice(0, 7)}`);

if (report.errors.length > 0) {
  console.error(`\n${report.errors.length} problem(s):`);
  for (const error of report.errors) console.error(`  - ${error}`);
  process.exitCode = 1;
}
