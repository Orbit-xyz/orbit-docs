import { gitConfig } from '@/lib/shared';

/** Marks a sample that the testnet workflow runs from the same file the page shows. */
export function TestedOnTestnet() {
  return (
    <p className="text-sm text-fd-muted-foreground">
      This sample is run against testnet every week.{' '}
      <a
        href={`https://github.com/${gitConfig.user}/${gitConfig.repo}/actions/workflows/testnet.yml`}
        target="_blank"
        rel="noreferrer"
      >
        See the latest run
      </a>
      .
    </p>
  );
}
