/**
 * Updates data/ from a local checkout of Orbit-xyz/Orbit.
 *
 *   npm run sync:upstream -- ../Orbit
 *
 * Reads committed files at the checkout's HEAD, so local edits there are ignored.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { extractRoutes } from '../lib/api-coverage.ts';
import { extractContractErrors } from '../lib/contract-errors.ts';

const checkout = process.argv[2];
if (!checkout) {
  console.error('Usage: npm run sync:upstream -- <path to an Orbit-xyz/Orbit checkout>');
  process.exit(1);
}

const git = (...args: string[]) =>
  execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const pinFile = 'data/orbit-upstream.json';
const pin = JSON.parse(fs.readFileSync(pinFile, 'utf8')) as { commit: string; abiPath: string };
const commit = git('rev-parse', 'HEAD').trim();

const routes = git('ls-tree', '-r', '--name-only', 'HEAD', 'apps/backend/')
  .split('\n')
  .filter((file) => /^apps\/backend\/(routes\/)?[^/]+\.js$/.test(file))
  .flatMap((file) => extractRoutes(git('show', `HEAD:${file}`), file))
  .sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));

fs.writeFileSync('data/orbit_soroban.abi.json', git('show', `HEAD:${pin.abiPath}`));
const errors = extractContractErrors(git('show', 'HEAD:contracts/soroban/src/errors.rs'));
fs.writeFileSync('data/orbit-contract-errors.json', `${JSON.stringify(errors, null, 2)}\n`);
fs.writeFileSync('data/orbit-backend-routes.json', `${JSON.stringify(routes, null, 2)}\n`);
fs.writeFileSync(pinFile, `${JSON.stringify({ ...pin, commit }, null, 2)}\n`);
console.log(`Synced ${routes.length} route registrations, ${errors.length} error codes and the contract ABI from ${commit.slice(0, 7)}`);
