import { describe, expect, it } from 'vitest';
import {
  buildApiCoverageReport,
  extractRoutes,
  pageOperations,
  renderApiMarkdown,
  specOperations,
} from './api-coverage';

const backend = extractRoutes(
  `app.use('/graphql', handler);
   app.get('/plans/:id', async (req, res) => {});
   app.post(
     "/plans", auth, handler);
   otherapp.get('/nope', handler);
   app.get('trust proxy');`,
  'index.js',
);

describe('extractRoutes', () => {
  it('reads literal routes and converts parameters', () => {
    expect(backend).toEqual([
      { method: 'GET', path: '/plans/{id}', source: 'index.js' },
      { method: 'POST', path: '/plans', source: 'index.js' },
    ]);
  });
});

describe('specOperations', () => {
  it('ignores path-level keys that are not methods', () => {
    expect(specOperations({ '/a': { get: {}, parameters: [], delete: {} } })).toEqual([
      { method: 'GET', path: '/a' },
      { method: 'DELETE', path: '/a' },
    ]);
  });
});

describe('buildApiCoverageReport', () => {
  it('matches routes whose parameter names differ, and does not fail on missing ones', () => {
    const report = buildApiCoverageReport(backend, [{ method: 'GET', path: '/plans/{planId}' }], []);
    expect(report).toMatchObject({ total: 2, documented: 1, percent: 50, errors: [] });
    expect(renderApiMarkdown(report)).toContain('- `POST /plans` (index.js)');
  });

  it('counts a route registered twice once', () => {
    expect(buildApiCoverageReport([...backend, ...backend], [], []).total).toBe(2);
  });

  it('reports spec operations and pages the backend does not serve', () => {
    const { errors } = buildApiCoverageReport(
      backend,
      [{ method: 'DELETE', path: '/plans/{id}' }],
      [{ file: 'a.mdx', operations: pageOperations('<Endpoint method="POST" path="/gone" />') }],
    );
    expect(errors).toEqual([
      'openapi.yaml: DELETE /plans/{id} is not served by the backend',
      'a.mdx: POST /gone is not served by the backend',
    ]);
  });
});
