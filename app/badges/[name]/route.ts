import { loadApiCoverage } from '@/lib/api-coverage';
import { loadCoverage } from '@/lib/contract-coverage';

export const dynamic = 'force-static';
export const dynamicParams = false;

const badges = {
  'contract-coverage.json': { label: 'contract functions documented', load: () => loadCoverage().report },
  'api-coverage.json': { label: 'API routes documented', load: () => loadApiCoverage() },
};

export function generateStaticParams() {
  return Object.keys(badges).map((name) => ({ name }));
}

/** Coverage numbers in the format of https://shields.io/badges/endpoint-badge, used by the README. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const { label, load } = badges[name as keyof typeof badges];
  const { documented, total } = load();
  return Response.json({ schemaVersion: 1, label, message: `${documented} of ${total}`, color: '2C2C2C' });
}
