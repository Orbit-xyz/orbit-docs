import { describe, expect, it } from 'vitest';
import { type UpstreamSnapshot, compareSnapshots, hasDrift, renderDrift } from './upstream-drift';

const fn = (name: string, type: string) => ({
  name,
  mutating: true,
  inputs: [{ name: 'user', type }],
  output: null,
});
const snapshot = (functions: unknown[], routes: UpstreamSnapshot['routes'], errors: UpstreamSnapshot['errors'] = []) =>
  ({ abi: { functions }, routes, errors }) as unknown as UpstreamSnapshot;

const before = snapshot([fn('pull_funds', 'address'), fn('cancel_vault', 'address')], [{ method: 'GET', path: '/plans' }]);

describe('compareSnapshots', () => {
  it('finds nothing between identical snapshots, even with duplicate routes', () => {
    const same = { ...before, routes: [...before.routes, ...before.routes] };
    const drift = compareSnapshots(before, same);
    expect(hasDrift(drift)).toBe(false);
    expect(renderDrift(drift, 'a'.repeat(40), 'b'.repeat(40))).toContain('No entrypoint, error code or route has changed');
  });

  it('reports changed signatures and new or removed routes', () => {
    const after = snapshot([fn('pull_funds', 'u64'), fn('cancel_vault', 'address')], [{ method: 'POST', path: '/plans' }], [
      { enum: 'OrbitContractError', name: 'NewError', code: 327 },
    ]);
    const drift = compareSnapshots(before, after);
    expect(drift[0].added).toHaveLength(1);
    expect(drift[0].added[0]).toContain('pull_funds');
    expect(drift[0].removed).toHaveLength(1);
    expect(drift[1].added).toEqual(['OrbitContractError::NewError = 327']);
    expect(drift[2]).toMatchObject({ added: ['POST /plans'], removed: ['GET /plans'] });

    const report = renderDrift(drift, 'a'.repeat(40), 'b'.repeat(40));
    expect(report).toContain('[`aaaaaaa`]');
    expect(report).toContain('- `POST /plans`');
    expect(report).toContain('npm run sync:upstream');
  });
});
