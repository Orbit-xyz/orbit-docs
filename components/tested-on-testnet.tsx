import { gitConfig } from '@/lib/shared';

const repo = `${gitConfig.user}/${gitConfig.repo}`;

/** Date of the last successful testnet run, or null when GitHub cannot be reached. */
async function lastSuccess(): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/testnet.yml/runs?branch=main&status=success&per_page=1`,
      { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(5_000) },
    );
    if (!response.ok) return null;
    const { workflow_runs: runs } = (await response.json()) as { workflow_runs: { updated_at: string }[] };
    return runs[0]?.updated_at ?? null;
  } catch {
    return null;
  }
}

/** Marks a sample that the testnet workflow runs from the same file the page shows. */
export async function TestedOnTestnet() {
  const date = await lastSuccess();
  return (
    <p className="text-sm text-fd-muted-foreground">
      {date ? (
        <>
          Tested against testnet on{' '}
          <time dateTime={date}>
            {new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
          </time>
          .
        </>
      ) : (
        'This sample is run against testnet every week.'
      )}{' '}
      <a href={`https://github.com/${repo}/actions/workflows/testnet.yml`} target="_blank" rel="noreferrer">
        See the latest run
      </a>
      .
    </p>
  );
}
