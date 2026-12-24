'use client';

import { useMemo, useState } from 'react';
import type { OpenApiEndpoint } from '@/lib/openapi';

const METHOD_BADGE: Record<string, string> = {
  GET: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-400',
  POST: 'bg-blue-500/15 text-blue-800 dark:text-blue-400',
  PUT: 'bg-amber-500/15 text-amber-800 dark:text-amber-400',
  PATCH: 'bg-violet-500/15 text-violet-800 dark:text-violet-400',
  DELETE: 'bg-red-500/15 text-red-800 dark:text-red-400',
};

interface OpenApiExplorerProps {
  endpoints: OpenApiEndpoint[];
  defaultBaseUrl: string;
}

/**
 * Interactive OpenAPI 3.1.0 explorer and request builder backed by `public/openapi.yaml`.
 */
export function OpenApiExplorer({ endpoints, defaultBaseUrl }: OpenApiExplorerProps) {
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState('All');
  const [selectedId, setSelectedId] = useState(endpoints[0]?.id ?? '');
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [apiKey, setApiKey] = useState('');
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [bodyDrafts, setBodyDrafts] = useState<Record<string, string>>({});
  const [snippetTab, setSnippetTab] = useState<'curl' | 'typescript'>('curl');
  const [responseState, setResponseState] = useState<{
    status?: number;
    body?: string;
    error?: string;
    loading: boolean;
  }>({ loading: false });

  const tags = useMemo(
    () => ['All', ...Array.from(new Set(endpoints.map((ep) => ep.tag)))],
    [endpoints],
  );

  const filteredEndpoints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return endpoints.filter((ep) => {
      if (selectedTag !== 'All' && ep.tag !== selectedTag) return false;
      if (!q) return true;
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.summary.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q)
      );
    });
  }, [endpoints, search, selectedTag]);

  const active =
    filteredEndpoints.find((ep) => ep.id === selectedId) ??
    filteredEndpoints[0] ??
    endpoints[0];

  if (!active) return null;

  const activeBody = bodyDrafts[active.id] ?? active.requestBodyExample ?? '';

  function buildTargetUrl(): string {
    const normalizedBase = baseUrl.replace(/\/+$/, '');
    let resolvedPath = active.path;
    const queryPairs: string[] = [];

    for (const p of active.parameters) {
      const value =
        paramValues[`${active.id}:${p.name}`] ?? p.example ?? `{${p.name}}`;
      if (p.in === 'path') {
        resolvedPath = resolvedPath.replace(`{${p.name}}`, encodeURIComponent(value));
      } else if (p.in === 'query' && value && !value.startsWith('{')) {
        queryPairs.push(`${encodeURIComponent(p.name)}=${encodeURIComponent(value)}`);
      }
    }

    const qs = queryPairs.length > 0 ? `?${queryPairs.join('&')}` : '';
    return `${normalizedBase}${resolvedPath}${qs}`;
  }

  const targetUrl = buildTargetUrl();

  // Header parameters (for example Idempotency-Key) that the user filled in.
  const headerParams = active.parameters
    .filter((p) => p.in === 'header')
    .map((p) => [p.name, (paramValues[`${active.id}:${p.name}`] ?? p.example ?? '').trim()] as const)
    .filter(([, value]) => value !== '');
  const hasBody = ['POST', 'PUT', 'PATCH'].includes(active.method) && Boolean(activeBody.trim());

  const curlSnippet = [
    `curl -X ${active.method} "${targetUrl}"`,
    active.requiresAuth
      ? `  -H "Authorization: Bearer ${apiKey || 'orb_test_your_api_key'}"`
      : null,
    hasBody ? '  -H "Content-Type: application/json"' : null,
    ...headerParams.map(([name, value]) => `  -H "${name}: ${value}"`),
    hasBody ? `  -d '${activeBody.replace(/'/g, "'\\''")}'` : null,
  ]
    .filter(Boolean)
    .join(' \\\n');

  const tsSnippet = [
    `const res = await fetch("${targetUrl}", {`,
    `  method: "${active.method}",`,
    `  headers: {`,
    active.requiresAuth
      ? `    Authorization: \`Bearer \${process.env.ORBIT_API_KEY}\`,`
      : null,
    hasBody ? `    "Content-Type": "application/json",` : null,
    ...headerParams.map(([name, value]) => `    ${JSON.stringify(name)}: ${JSON.stringify(value)},`),
    `  },`,
    hasBody ? `  body: JSON.stringify(${activeBody}),` : null,
    `});`,
    `const data = await res.json();`,
  ]
    .filter(Boolean)
    .join('\n');

  async function sendRequest() {
    setResponseState({ loading: true });
    try {
      const headers: Record<string, string> = {};
      if (active.requiresAuth && apiKey.trim()) {
        headers.Authorization = `Bearer ${apiKey.trim()}`;
      }
      if (hasBody) {
        headers['Content-Type'] = 'application/json';
      }
      for (const [name, value] of headerParams) {
        headers[name] = value;
      }

      const res = await fetch(targetUrl, {
        method: active.method,
        headers,
        body: hasBody ? activeBody : undefined,
      });
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // Leave non-JSON payload as plain text
      }
      setResponseState({ loading: false, status: res.status, body: formatted });
    } catch (err) {
      setResponseState({
        loading: false,
        error: `${(err as Error).message}. Ensure your Merchant API is reachable and CORS is enabled.`,
      });
    }
  }

  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border bg-fd-card text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter endpoints..."
            aria-label="Filter OpenAPI endpoints"
            className="rounded-lg border bg-fd-background px-3 py-1.5 text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
          />
          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            aria-label="Filter by tag"
            className="rounded-lg border bg-fd-background px-2.5 py-1.5 text-xs text-fd-foreground"
          >
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            aria-label="API Base URL"
            placeholder="http://localhost:3001"
            className="w-48 rounded-lg border bg-fd-background px-2.5 py-1.5 font-mono text-xs text-fd-foreground"
          />
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            aria-label="Bearer API Key"
            placeholder="Bearer orb_test_..."
            className="w-44 rounded-lg border bg-fd-background px-2.5 py-1.5 font-mono text-xs text-fd-foreground"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
        <div className="max-h-[540px] overflow-y-auto border-b p-2 md:border-r md:border-b-0">
          {filteredEndpoints.map((ep) => {
            const selected = ep.id === active.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => {
                  setSelectedId(ep.id);
                  setResponseState({ loading: false });
                }}
                className={`mb-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs ${
                  selected
                    ? 'bg-fd-muted font-medium text-fd-foreground'
                    : 'text-fd-muted-foreground hover:bg-fd-muted/60 hover:text-fd-foreground'
                }`}
              >
                <span
                  className={`w-14 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-[10px] font-bold ${
                    METHOD_BADGE[ep.method] ?? ''
                  }`}
                >
                  {ep.method}
                </span>
                <span className="truncate font-mono">{ep.path}</span>
              </button>
            );
          })}
        </div>

        <div className="min-w-0 space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 font-mono text-xs font-bold ${
                    METHOD_BADGE[active.method] ?? ''
                  }`}
                >
                  {active.method}
                </span>
                <code className="font-mono text-sm font-semibold text-fd-foreground">
                  {active.path}
                </code>
                {active.requiresAuth && (
                  <span className="rounded border px-1.5 py-0.5 text-[10px] font-medium text-fd-muted-foreground">
                    Bearer Auth
                  </span>
                )}
              </div>
              <h4 className="mt-2 font-semibold text-fd-foreground">{active.summary}</h4>
              {active.description && (
                <p className="mt-1 text-xs leading-relaxed text-fd-muted-foreground">
                  {active.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={sendRequest}
              disabled={responseState.loading}
              className="rounded-lg bg-fd-primary px-3.5 py-1.5 text-xs font-semibold text-fd-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {responseState.loading ? 'Sending...' : 'Send Request'}
            </button>
          </div>

          {active.parameters.length > 0 && (
            <div className="space-y-2 rounded-lg border bg-fd-background p-3">
              <div className="text-xs font-semibold text-fd-foreground">Parameters</div>
              {active.parameters.map((param) => (
                <div
                  key={`${active.id}:${param.name}`}
                  className="grid items-center gap-2 sm:grid-cols-[150px_minmax(0,1fr)]"
                >
                  <div className="font-mono text-xs">
                    <span className="text-fd-foreground">{param.name}</span>{' '}
                    <span className="text-fd-muted-foreground">({param.in})</span>
                    {param.required && <span className="ml-1 text-red-700 dark:text-red-400">*</span>}
                  </div>
                  <input
                    type="text"
                    value={paramValues[`${active.id}:${param.name}`] ?? param.example ?? ''}
                    onChange={(e) =>
                      setParamValues((prev) => ({
                        ...prev,
                        [`${active.id}:${param.name}`]: e.target.value,
                      }))
                    }
                    placeholder={param.description ?? param.schemaType}
                    className="w-full min-w-0 rounded border bg-fd-card px-2.5 py-1 font-mono text-xs text-fd-foreground"
                  />
                </div>
              ))}
            </div>
          )}

          {['POST', 'PUT', 'PATCH'].includes(active.method) && active.requestBodyExample !== undefined && (
            <div>
              <label
                htmlFor="openapi-req-body"
                className="mb-1 block text-xs font-semibold text-fd-foreground"
              >
                Request Body (application/json)
              </label>
              <textarea
                id="openapi-req-body"
                rows={7}
                value={activeBody}
                onChange={(e) =>
                  setBodyDrafts((prev) => ({ ...prev, [active.id]: e.target.value }))
                }
                className="w-full rounded-lg border bg-fd-background p-3 font-mono text-xs text-fd-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
              />
            </div>
          )}

          <div className="rounded-lg border bg-fd-background p-3">
            <div className="mb-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSnippetTab('curl')}
                className={`rounded px-2 py-0.5 text-xs font-medium ${
                  snippetTab === 'curl'
                    ? 'bg-fd-muted text-fd-foreground'
                    : 'text-fd-muted-foreground'
                }`}
              >
                cURL
              </button>
              <button
                type="button"
                onClick={() => setSnippetTab('typescript')}
                className={`rounded px-2 py-0.5 text-xs font-medium ${
                  snippetTab === 'typescript'
                    ? 'bg-fd-muted text-fd-foreground'
                    : 'text-fd-muted-foreground'
                }`}
              >
                TypeScript
              </button>
            </div>
            <pre tabIndex={0} className="overflow-x-auto font-mono text-xs text-fd-foreground">
              {snippetTab === 'curl' ? curlSnippet : tsSnippet}
            </pre>
          </div>

          {(responseState.status !== undefined || responseState.error) && (
            <div className="rounded-lg border bg-fd-background p-3">
              <div className="mb-1 text-xs font-semibold text-fd-foreground">
                {responseState.error ? 'Request Error' : `Live Response (${responseState.status})`}
              </div>
              <pre tabIndex={0} className="max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-fd-foreground">
                {responseState.error ?? responseState.body}
              </pre>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-semibold text-fd-foreground">Documented Responses</div>
            <div className="space-y-2">
              {active.responses.map((resp) => (
                <details key={resp.status} className="rounded-lg border bg-fd-background p-2.5 text-xs">
                  <summary className="cursor-pointer font-mono font-medium text-fd-foreground">
                    {resp.status}: {resp.description || 'Response'}
                  </summary>
                  {resp.exampleJson && (
                    <pre tabIndex={0} className="mt-2 overflow-x-auto font-mono text-[11px] text-fd-muted-foreground">
                      {resp.exampleJson}
                    </pre>
                  )}
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
