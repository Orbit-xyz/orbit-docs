import { CoverageBar } from '@/components/coverage-bar';
import { type ApiCoverageReport, loadApiCoverage } from '@/lib/api-coverage';
import { loadCoverage } from '@/lib/contract-coverage';

function RouteTable({ routes, sourceUrl }: { routes: ApiCoverageReport['routes']; sourceUrl: string }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Method</th>
          <th>Path</th>
          <th>Source</th>
        </tr>
      </thead>
      <tbody>
        {routes.map((route) => (
          <tr key={`${route.method} ${route.path}`}>
            <td>{route.method}</td>
            <td>
              <code>{route.path}</code>
            </td>
            <td>
              <a href={`${sourceUrl}/${route.source}`}>{route.source.replace('apps/backend/', '')}</a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** OpenAPI coverage of the backend's routes, computed from the pinned route list at build time. */
export function ApiCoverage() {
  const report = loadApiCoverage();
  const { upstream } = loadCoverage();
  const sourceUrl = `https://github.com/${upstream.repository}/blob/${upstream.commit}`;

  return (
    <>
      <p>
        <strong>
          {report.documented} of {report.total}
        </strong>{' '}
        routes are in the OpenAPI spec ({report.percent}%), checked against commit{' '}
        <code>{upstream.commit.slice(0, 7)}</code>.
      </p>
      <CoverageBar value={report.documented} max={report.total} label="Documented routes" />
      <h2 id="documented">Documented</h2>
      <RouteTable routes={report.routes.filter((route) => route.documented)} sourceUrl={sourceUrl} />
      <h2 id="not-documented-yet">Not documented yet</h2>
      <RouteTable routes={report.routes.filter((route) => !route.documented)} sourceUrl={sourceUrl} />
    </>
  );
}
