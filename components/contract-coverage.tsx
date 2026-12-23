import Link from 'next/link';
import { type EntrypointCoverage, loadCoverage } from '@/lib/contract-coverage';

function EntrypointTable({ entries }: { entries: EntrypointCoverage[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Entrypoint</th>
          <th>Kind</th>
          <th>ABI signature</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.name}>
            <td>
              {entry.route ? (
                <Link href={entry.route}>
                  <code>{entry.name}</code>
                </Link>
              ) : (
                <code>{entry.name}</code>
              )}
            </td>
            <td>{entry.mutating ? 'Write' : 'Read'}</td>
            <td>
              <code>{entry.signature}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Contract reference coverage, computed from the pinned ABI at build time. */
export function ContractCoverage() {
  const { report, upstream } = loadCoverage();
  const documented = report.entrypoints.filter((entry) => entry.route);
  const missing = report.entrypoints.filter((entry) => !entry.route);

  return (
    <>
      <p>
        <strong>
          {report.documented} of {report.total}
        </strong>{' '}
        entrypoints have a reference page ({report.percent}%), checked against{' '}
        <a href={`https://github.com/${upstream.repository}/blob/${upstream.commit}/${upstream.abiPath}`}>
          commit <code>{upstream.commit.slice(0, 7)}</code>
        </a>
        .
      </p>
      <progress
        className="h-2 w-full accent-fd-foreground"
        value={report.documented}
        max={report.total}
        aria-label="Documented entrypoints"
      />
      <h2 id="documented">Documented</h2>
      <EntrypointTable entries={documented} />
      <h2 id="not-documented-yet">Not documented yet</h2>
      <EntrypointTable entries={missing} />
    </>
  );
}
