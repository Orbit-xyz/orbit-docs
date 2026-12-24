/**
 * Checks public/openapi.yaml and `<Endpoint>` tags against the pinned backend routes.
 *
 *   npm run check:api                    # summary, exits 1 on drift
 *   npm run check:api -- --out coverage  # also writes api-coverage.{md,json}
 *
 * Undocumented routes are reported but never fail the check.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadApiCoverage, renderApiMarkdown } from '../lib/api-coverage.ts';

const { values } = parseArgs({ options: { out: { type: 'string' } } });
const report = loadApiCoverage();
const markdown = renderApiMarkdown(report);

if (values.out) {
  fs.mkdirSync(values.out, { recursive: true });
  fs.writeFileSync(path.join(values.out, 'api-coverage.md'), markdown);
  fs.writeFileSync(path.join(values.out, 'api-coverage.json'), `${JSON.stringify(report, null, 2)}\n`);
}
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

console.log(`API coverage: ${report.documented}/${report.total} backend routes (${report.percent}%)`);
if (report.errors.length > 0) {
  console.error(`\n${report.errors.length} problem(s):`);
  for (const error of report.errors) console.error(`  - ${error}`);
  process.exitCode = 1;
}
