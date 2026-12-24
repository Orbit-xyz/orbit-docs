import type { BackendRoute } from './api-coverage.ts';
import { type ContractAbi, abiSignature, formatSignature } from './contract-coverage.ts';

export interface UpstreamSnapshot {
  abi: ContractAbi;
  routes: Pick<BackendRoute, 'method' | 'path'>[];
  errors: { enum: string; name: string; code: number }[];
}

export interface Drift {
  title: string;
  added: string[];
  removed: string[];
}

function diff(title: string, before: string[], after: string[]): Drift {
  return {
    title,
    added: [...new Set(after)].filter((entry) => !before.includes(entry)).sort(),
    removed: [...new Set(before)].filter((entry) => !after.includes(entry)).sort(),
  };
}

/** Compares two snapshots of Orbit. A changed signature is one removed and one added entry. */
export function compareSnapshots(before: UpstreamSnapshot, after: UpstreamSnapshot): Drift[] {
  const signatures = ({ abi }: UpstreamSnapshot) => abi.functions.map((fn) => formatSignature(abiSignature(fn)));
  const routes = (snapshot: UpstreamSnapshot) => snapshot.routes.map(({ method, path }) => `${method} ${path}`);
  const errors = (snapshot: UpstreamSnapshot) => snapshot.errors.map((e) => `${e.enum}::${e.name} = ${e.code}`);
  return [
    diff('Contract entrypoints', signatures(before), signatures(after)),
    diff('Contract error codes', errors(before), errors(after)),
    diff('Backend routes', routes(before), routes(after)),
  ];
}

export function hasDrift(drift: Drift[]): boolean {
  return drift.some(({ added, removed }) => added.length > 0 || removed.length > 0);
}

/** Renders the drift as Markdown, for a job summary or an issue body. */
export function renderDrift(drift: Drift[], from: string, to: string): string {
  const link = (commit: string) => `[\`${commit.slice(0, 7)}\`](https://github.com/Orbit-xyz/Orbit/commit/${commit})`;
  const list = (label: string, entries: string[]) =>
    entries.length > 0 ? [`**${label} (${entries.length})**`, '', ...entries.map((entry) => `- \`${entry}\``), ''] : [];
  const lines = ['## Docs drift', '', `The docs are pinned to Orbit ${link(from)}. The latest commit is ${link(to)}.`, ''];

  if (!hasDrift(drift)) return [...lines, 'No entrypoint, error code or route has changed.', ''].join('\n');
  for (const { title, added, removed } of drift) {
    if (added.length + removed.length === 0) continue;
    lines.push(`### ${title}`, '', ...list('Added upstream', added), ...list('Removed upstream', removed));
  }
  lines.push(
    'To update the docs, run `npm run sync:upstream -- <path to an Orbit clone>`, then fix what `npm run check:contracts` and `npm run check:api` report.',
    '',
  );
  return lines.join('\n');
}
