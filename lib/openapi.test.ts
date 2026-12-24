import { describe, expect, it } from 'vitest';
import {
  type OpenApiDocument,
  buildExampleFromSchema,
  extractEndpoints,
  loadOpenApiDocument,
  resolveJsonPointer,
  resolveSchema,
  validateOpenApiSpec,
} from './openapi';

const doc: OpenApiDocument = {
  openapi: '3.1.0',
  info: { title: 'Test', version: '1' },
  security: [{ apiKey: [] }],
  paths: {
    '/plans/{id}': {
      get: {
        tags: ['Plans'],
        summary: 'Get a plan',
        security: [],
        parameters: [{ $ref: '#/components/parameters/Id' }],
        responses: {
          '200': {
            description: 'A plan',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Plan' } } },
          },
        },
      },
    },
    '/plans': {
      post: {
        summary: 'Create a plan',
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Plan' } } } },
        responses: { '201': { description: 'Created' } },
      },
    },
  },
  components: {
    schemas: {
      Plan: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string', example: 'Pro' }, amount: { type: 'integer' } },
      },
      Extra: { type: 'object', required: ['active'], properties: { active: { type: 'boolean' } } },
      Tree: { type: 'object', properties: { child: { $ref: '#/components/schemas/Tree' } } },
      'a/b~c': { type: 'string' },
    },
    parameters: { Id: { name: 'id', in: 'path', required: true, schema: { type: ['string', 'null'] } } },
  } as OpenApiDocument['components'],
};

describe('resolveJsonPointer', () => {
  it('follows pointers, including escaped segments', () => {
    expect(resolveJsonPointer(doc, '#/info/title')).toBe('Test');
    expect(resolveJsonPointer(doc, '#/components/schemas/a~1b~0c')).toEqual({ type: 'string' });
  });

  it('returns undefined for missing or external targets', () => {
    expect(resolveJsonPointer(doc, '#/components/schemas/Nope')).toBeUndefined();
    expect(resolveJsonPointer(doc, 'other.yaml#/Plan')).toBeUndefined();
  });
});

describe('resolveSchema', () => {
  it('merges allOf parts and their required fields', () => {
    const merged = resolveSchema(doc, {
      allOf: [{ $ref: '#/components/schemas/Plan' }, { $ref: '#/components/schemas/Extra' }],
    });
    expect(merged).toMatchObject({
      type: 'object',
      required: ['name', 'active'],
      properties: { name: { type: 'string' }, active: { type: 'boolean' } },
    });
  });

  it('stops at circular references', () => {
    expect(resolveSchema(doc, { $ref: '#/components/schemas/Tree' })).toEqual({
      type: 'object',
      properties: { child: { $circularRef: '#/components/schemas/Tree' } },
    });
  });

  it('leaves an unresolvable reference as it is', () => {
    expect(resolveSchema(doc, { $ref: '#/nope' })).toEqual({ $ref: '#/nope' });
  });
});

describe('buildExampleFromSchema', () => {
  it.each([
    [{ example: 0, default: 5 }, 0],
    [{ type: 'string', default: 'x' }, 'x'],
    [{ const: 'active' }, 'active'],
    [{ enum: ['test', 'live'] }, 'test'],
    [{ type: 'number' }, 1],
    [{ type: 'boolean' }, true],
    [{ type: ['integer', 'null'] }, 1],
    [{ type: 'array', items: { type: 'string' } }, ['string']],
    [{ type: 'array' }, []],
    [{ type: 'object', properties: { at: { type: 'string', format: 'date-time' } } }, { at: '2026-12-04T12:00:00Z' }],
    [undefined, undefined],
  ])('builds an example for %j', (schema, expected) => {
    expect(buildExampleFromSchema(schema)).toEqual(expected);
  });
});

describe('extractEndpoints', () => {
  const endpoints = extractEndpoints(doc);

  it('reads parameters through references', () => {
    expect(endpoints[0]).toMatchObject({ method: 'GET', path: '/plans/{id}', tag: 'Plans', requiresAuth: false });
    expect(endpoints[0].parameters).toMatchObject([
      { name: 'id', in: 'path', required: true, schemaType: 'string | null' },
    ]);
  });

  it('uses the document security by default and builds a request body', () => {
    expect(endpoints[1].requiresAuth).toBe(true);
    expect(JSON.parse(endpoints[1].requestBodyExample!)).toEqual({ name: 'Pro', amount: 1 });
  });
});

describe('validateOpenApiSpec', () => {
  it('accepts a valid document and the real spec', () => {
    expect(validateOpenApiSpec(doc)).toEqual([]);
    expect(validateOpenApiSpec(loadOpenApiDocument())).toEqual([]);
  });

  it('reports missing metadata, summaries, responses and references', () => {
    expect(validateOpenApiSpec({})).toHaveLength(3);
    expect(
      validateOpenApiSpec({ ...doc, paths: { plans: { get: { x: { $ref: '#/components/schemas/Nope' } } } } }),
    ).toEqual([
      'Path "plans" must start with "/"',
      'GET plans is missing a summary',
      'GET plans must define at least one response',
      'Unresolved OpenAPI $ref pointer: #/components/schemas/Nope',
    ]);
  });
});
