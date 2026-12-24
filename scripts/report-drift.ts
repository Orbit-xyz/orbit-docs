/**
 * Compares data/ in the working tree with the committed version and prints what changed upstream.
 * Run it after `npm run sync:upstream`.
 *
 *   node scripts/report-drift.ts --out drift.md
 *
 * Writes the file only when there is drift.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { compareSnapshots, hasDrift, renderDrift } from '../lib/upstream-drift.ts';

const { values } = parseArgs({ options: { out: { type: 'string' } } });

const committed = (file: string) =>
  execFileSync('git', ['show', `HEAD:${file}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const current = (file: string) => fs.readFileSync(file, 'utf8');

const load = (read: (file: string) => string) => ({
  abi: JSON.parse(read('data/orbit_soroban.abi.json')),
  routes: JSON.parse(read('data/orbit-backend-routes.json')),
  errors: JSON.parse(read('data/orbit-contract-errors.json')),
  commit: JSON.parse(read('data/orbit-upstream.json')).commit as string,
});

const before = load(committed);
const after = load(current);
const drift = compareSnapshots(before, after);
const markdown = renderDrift(drift, before.commit, after.commit);

if (values.out && hasDrift(drift)) fs.writeFileSync(values.out, markdown);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
console.log(markdown);
