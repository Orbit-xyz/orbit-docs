import fs from 'node:fs';
import path from 'node:path';
import { load as loadYaml } from 'js-yaml';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface OpenApiParameter {
  name: string;
  in: 'path' | 'query' | 'header';
  required: boolean;
  description?: string;
  schemaType: string;
  example?: string;
}

export interface OpenApiResponseSummary {
  status: string;
  description: string;
  exampleJson?: string;
}

export interface OpenApiEndpoint {
  id: string;
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  description: string;
  requiresAuth: boolean;
  parameters: OpenApiParameter[];
  requestBodyExample?: string;
  requestBodySchema?: Record<string, unknown>;
  responses: OpenApiResponseSummary[];
}

export interface OpenApiDocument {
  openapi?: string;
  info?: { title?: string; version?: string; description?: string };
  servers?: Array<{ url: string; description?: string }>;
  security?: Array<Record<string, unknown>>;
  paths?: Record<string, Record<string, unknown>>;
  components?: {
    schemas?: Record<string, unknown>;
    responses?: Record<string, unknown>;
    securitySchemes?: Record<string, unknown>;
  };
}

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export function loadOpenApiDocument(
  filePath: string = path.join(process.cwd(), 'public', 'openapi.yaml'),
): OpenApiDocument {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = loadYaml(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`Invalid OpenAPI YAML in ${filePath}`);
  }
  return parsed as OpenApiDocument;
}

/**
 * Resolves a local JSON pointer like `#/components/schemas/Plan`.
 */
export function resolveJsonPointer(doc: OpenApiDocument, pointer: string): unknown {
  if (!pointer.startsWith('#/')) return undefined;
  const segments = pointer
    .slice(2)
    .split('/')
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current: unknown = doc;
  for (const segment of segments) {
    if (!current || typeof current !== 'object' || !(segment in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

/**
 * Recursively resolves `$ref` and `allOf` in a schema node without infinite loops.
 */
export function resolveSchema(
  doc: OpenApiDocument,
  node: unknown,
  seen: Set<string> = new Set(),
): unknown {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map((item) => resolveSchema(doc, item, seen));

  const record = node as Record<string, unknown>;
  if (typeof record.$ref === 'string') {
    if (seen.has(record.$ref)) return { $circularRef: record.$ref };
    const target = resolveJsonPointer(doc, record.$ref);
    if (!target) return record;
    const nextSeen = new Set(seen);
    nextSeen.add(record.$ref);
    return resolveSchema(doc, target, nextSeen);
  }

  if (Array.isArray(record.allOf)) {
    const mergedProps: Record<string, unknown> = {};
    const required = new Set<string>();
    for (const part of record.allOf) {
      const resolved = resolveSchema(doc, part, seen) as Record<string, unknown> | undefined;
      if (resolved?.properties && typeof resolved.properties === 'object') {
        Object.assign(mergedProps, resolved.properties);
      }
      if (Array.isArray(resolved?.required)) {
        for (const req of resolved.required) {
          if (typeof req === 'string') required.add(req);
        }
      }
    }
    return {
      type: 'object',
      ...(required.size > 0 ? { required: [...required] } : {}),
      properties: mergedProps,
    };
  }

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    out[key] = resolveSchema(doc, value, seen);
  }
  return out;
}

/**
 * Generates an example JSON value from a resolved JSON Schema object.
 */
export function buildExampleFromSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== 'object') return undefined;
  const s = schema as Record<string, unknown>;

  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (s.const !== undefined) return s.const;
  if (Array.isArray(s.enum) && s.enum.length > 0) return s.enum[0];
  if (Array.isArray(s.type)) {
    // OpenAPI 3.1 nullable types, such as [string, 'null'].
    return buildExampleFromSchema({ ...s, type: s.type.find((type) => type !== 'null') });
  }

  if (s.type === 'object' || s.properties) {
    const result: Record<string, unknown> = {};
    const props = (s.properties as Record<string, unknown>) || {};
    for (const [key, propSchema] of Object.entries(props)) {
      result[key] = buildExampleFromSchema(propSchema);
    }
    return result;
  }

  if (s.type === 'array') {
    const item = buildExampleFromSchema(s.items);
    return item === undefined ? [] : [item];
  }

  if (s.type === 'integer' || s.type === 'number') return 1;
  if (s.type === 'boolean') return true;
  if (s.format === 'uuid') return '7c1e2d4a-0f6b-4a8e-9d51-3b2c9a1f6e20';
  if (s.format === 'date-time') return '2026-12-04T12:00:00Z';
  if (s.format === 'uri') return 'https://example.com/webhooks/orbit';
  if (s.type === 'string') return 'string';
  return null;
}

function collectAllRefs(node: unknown, refs: string[] = []): string[] {
  if (!node || typeof node !== 'object') return refs;
  if (Array.isArray(node)) {
    for (const item of node) collectAllRefs(item, refs);
    return refs;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === '$ref' && typeof value === 'string') {
      refs.push(value);
    } else {
      collectAllRefs(value, refs);
    }
  }
  return refs;
}

/**
 * Validates required OpenAPI 3.x metadata, paths, methods, responses, and `$ref` targets.
 */
export function validateOpenApiSpec(doc: OpenApiDocument): string[] {
  const errors: string[] = [];

  if (!doc.openapi || !String(doc.openapi).startsWith('3.')) {
    errors.push('Missing or unsupported `openapi` version (expected 3.x)');
  }
  if (!doc.info?.title || !doc.info?.version) {
    errors.push('OpenAPI `info.title` and `info.version` are required');
  }
  if (!doc.paths || Object.keys(doc.paths).length === 0) {
    errors.push('OpenAPI `paths` must define at least one endpoint');
    return errors;
  }

  for (const [routePath, pathItem] of Object.entries(doc.paths)) {
    if (!routePath.startsWith('/')) {
      errors.push(`Path "${routePath}" must start with "/"`);
    }
    if (!pathItem || typeof pathItem !== 'object') continue;

    for (const [methodKey, op] of Object.entries(pathItem)) {
      const upper = methodKey.toUpperCase() as HttpMethod;
      if (!HTTP_METHODS.includes(upper)) continue;

      const operation = op as Record<string, unknown>;
      if (!operation.summary) {
        errors.push(`${upper} ${routePath} is missing a summary`);
      }
      const responses = operation.responses as Record<string, unknown> | undefined;
      if (!responses || Object.keys(responses).length === 0) {
        errors.push(`${upper} ${routePath} must define at least one response`);
      }
    }
  }

  for (const ref of collectAllRefs(doc)) {
    if (resolveJsonPointer(doc, ref) === undefined) {
      errors.push(`Unresolved OpenAPI $ref pointer: ${ref}`);
    }
  }

  return errors;
}

/**
 * Extracts normalized endpoint definitions from an OpenAPI document for UI rendering.
 */
export function extractEndpoints(doc: OpenApiDocument): OpenApiEndpoint[] {
  const endpoints: OpenApiEndpoint[] = [];
  const paths = doc.paths ?? {};

  for (const [routePath, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue;

    for (const method of HTTP_METHODS) {
      const rawOp = pathItem[method.toLowerCase()] as Record<string, unknown> | undefined;
      if (!rawOp) continue;

      const rawParams = Array.isArray(rawOp.parameters) ? rawOp.parameters : [];
      const parameters: OpenApiParameter[] = rawParams.map((p) => {
        const resolved = resolveSchema(doc, p) as Record<string, unknown>;
        const schema = (resolved.schema ?? {}) as Record<string, unknown>;
        return {
          name: String(resolved.name ?? ''),
          in: (resolved.in as OpenApiParameter['in']) ?? 'query',
          required: Boolean(resolved.required),
          description: typeof resolved.description === 'string' ? resolved.description : undefined,
          schemaType: [schema.type ?? 'string'].flat().join(' | '),
          example: schema.example !== undefined ? String(schema.example) : undefined,
        };
      });

      let requestBodySchema: Record<string, unknown> | undefined;
      let requestBodyExample: string | undefined;
      const reqBody = resolveSchema(doc, rawOp.requestBody) as Record<string, unknown> | undefined;
      const reqJson = (reqBody?.content as Record<string, unknown> | undefined)?.[
        'application/json'
      ] as Record<string, unknown> | undefined;
      if (reqJson?.schema) {
        requestBodySchema = reqJson.schema as Record<string, unknown>;
        const ex = reqJson.example ?? buildExampleFromSchema(requestBodySchema);
        if (ex !== undefined) {
          requestBodyExample = JSON.stringify(ex, null, 2);
        }
      }

      const rawResponses = (rawOp.responses ?? {}) as Record<string, unknown>;
      const responses: OpenApiResponseSummary[] = Object.entries(rawResponses).map(
        ([status, respNode]) => {
          const resolved = (resolveSchema(doc, respNode) ?? {}) as Record<string, unknown>;
          const jsonContent = (resolved.content as Record<string, unknown> | undefined)?.[
            'application/json'
          ] as Record<string, unknown> | undefined;
          const exampleVal =
            jsonContent?.example ??
            (jsonContent?.schema ? buildExampleFromSchema(jsonContent.schema) : undefined);

          return {
            status,
            description: String(resolved.description ?? ''),
            exampleJson: exampleVal !== undefined ? JSON.stringify(exampleVal, null, 2) : undefined,
          };
        },
      );

      const tags = Array.isArray(rawOp.tags) ? rawOp.tags : [];
      const opSecurity = Array.isArray(rawOp.security) ? rawOp.security : doc.security;
      const requiresAuth = Array.isArray(opSecurity) && opSecurity.length > 0;

      endpoints.push({
        id: `${method.toLowerCase()}-${routePath.replace(/[^a-zA-Z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`,
        method,
        path: routePath,
        tag: typeof tags[0] === 'string' ? tags[0] : 'General',
        summary: String(rawOp.summary ?? routePath),
        description: String(rawOp.description ?? '').trim(),
        requiresAuth,
        parameters,
        requestBodySchema,
        requestBodyExample,
        responses,
      });
    }
  }

  return endpoints;
}
