import { OpenApiExplorer } from '@/components/openapi-explorer';
import { extractEndpoints, loadOpenApiDocument } from '@/lib/openapi';

/**
 * Server component wrapper that parses `public/openapi.yaml` at build/render time
 * and hydrates the interactive `<OpenApiExplorer />`.
 */
export function OpenApiPlayground() {
  const doc = loadOpenApiDocument();
  const endpoints = extractEndpoints(doc);
  const defaultBaseUrl = doc.servers?.[0]?.url ?? 'http://localhost:3001';

  return <OpenApiExplorer endpoints={endpoints} defaultBaseUrl={defaultBaseUrl} />;
}
