import fs from 'node:fs';
import path from 'node:path';
import { load as loadYaml } from 'js-yaml';

export interface ApiOperation {
  method: string;
  path: string;
}

export interface BackendRoute extends ApiOperation {
  /** Backend file that registers the route, relative to the Orbit repository. */
  source: string;
}

export interface ApiCoverageReport {
  total: number;
  documented: number;
  percent: number;
  /** Docs that describe operations the backend does not serve. These fail CI. */
  errors: string[];
  routes: (BackendRoute & { documented: boolean })[];
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/** Find `app.<method>('/path', ...)` registrations in Express source. */
export function extractRoutes(source: string, file: string): BackendRoute[] {
  const pattern = new RegExp(`\\bapp\\s*\\.\\s*(${METHODS.join('|')})\\s*\\(\\s*(['"\`])(/[^'"\`]*)\\2`, 'g');
  return [...source.matchAll(pattern)].map((match) => ({
    method: match[1].toUpperCase(),
    path: match[3].replace(/:(\w+)/g, '{$1}'),
    source: file,
  }));
}

/** Parameter names may differ between the spec and the backend, so they are ignored. */
function operationKey({ method, path: route }: ApiOperation): string {
  return `${method.toUpperCase()} ${route.replace(/\{[^}]+\}/g, '{}')}`;
}

export function specOperations(paths: Record<string, Record<string, unknown>>): ApiOperation[] {
  return Object.entries(paths).flatMap(([route, item]) =>
    METHODS.filter((method) => method in item).map((method) => ({
      method: method.toUpperCase(),
      path: route,
    })),
  );
}

/** Read `<Endpoint method="..." path="..." />` tags from a page. */
export function pageOperations(content: string): ApiOperation[] {
  return [...content.matchAll(/<Endpoint\b([^>]*)>/g)].flatMap(([, attributes]) => {
    const method = attributes.match(/\bmethod="([^"]+)"/)?.[1];
    const route = attributes.match(/\bpath="([^"]+)"/)?.[1];
    return method && route ? [{ method, path: route }] : [];
  });
}

export function buildApiCoverageReport(
  backend: BackendRoute[],
  spec: ApiOperation[],
  pages: { file: string; operations: ApiOperation[] }[],
): ApiCoverageReport {
  const unique = new Map<string, BackendRoute>();
  for (const route of backend) {
    if (!unique.has(operationKey(route))) unique.set(operationKey(route), route);
  }
  const documentedKeys = new Set(spec.map(operationKey));

  const errors = [
    ...spec
      .filter((operation) => !unique.has(operationKey(operation)))
      .map(({ method, path: route }) => `openapi.yaml: ${method} ${route} is not served by the backend`),
    ...pages.flatMap(({ file, operations }) =>
      operations
        .filter((operation) => !unique.has(operationKey(operation)))
        .map(({ method, path: route }) => `${file}: ${method} ${route} is not served by the backend`),
    ),
  ];

  const routes = [...unique]
    .map(([key, route]) => ({ ...route, documented: documentedKeys.has(key) }))
    .sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
  const documented = routes.filter((route) => route.documented).length;
  return {
    total: routes.length,
    documented,
    percent: routes.length === 0 ? 0 : Math.floor((documented / routes.length) * 100),
    errors,
    routes,
  };
}

/** Build the report for a checkout of this repository. */
export function loadApiCoverage(root: string = process.cwd()): ApiCoverageReport {
  const docsDir = path.join(root, 'content', 'docs');
  const spec = loadYaml(fs.readFileSync(path.join(root, 'public', 'openapi.yaml'), 'utf8')) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const pages = fs
    .readdirSync(docsDir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.mdx'))
    .sort()
    .map((file) => ({ file, operations: pageOperations(fs.readFileSync(path.join(docsDir, file), 'utf8')) }));

  return buildApiCoverageReport(
    JSON.parse(fs.readFileSync(path.join(root, 'data', 'orbit-backend-routes.json'), 'utf8')) as BackendRoute[],
    specOperations(spec.paths),
    pages,
  );
}

export function renderApiMarkdown(report: ApiCoverageReport): string {
  const missing = report.routes.filter((route) => !route.documented);
  return [
    '# API coverage',
    '',
    `**${report.documented} of ${report.total}** backend routes are in openapi.yaml (${report.percent}%).`,
    '',
    ...(report.errors.length
      ? ['## Drift', '', ...report.errors.map((error) => `- ${error}`), '']
      : ['No drift between the docs and the backend routes.', '']),
    ...(missing.length
      ? ['## Not documented yet', '', ...missing.map((r) => `- \`${r.method} ${r.path}\` (${r.source})`), '']
      : []),
  ].join('\n');
}
