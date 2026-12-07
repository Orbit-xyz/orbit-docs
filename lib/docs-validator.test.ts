import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateDocsDirectory } from './docs-validator';

let root: string;
let docsDir: string;

function write(relPath: string, content: string) {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function page(title = 'Title', description = 'Description', body = '') {
  return `---\ntitle: ${title}\ndescription: ${description}\n---\n\n${body}\n`;
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-docs-validator-'));
  docsDir = path.join(root, 'content', 'docs');
  fs.mkdirSync(docsDir, { recursive: true });
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('validateDocsDirectory', () => {
  it('passes a valid docs tree and counts pages and links', () => {
    write('content/docs/index.mdx', page('Home', 'Start here', '[Quickstart](/quickstart)'));
    write('content/docs/quickstart.mdx', page('Quickstart', 'Get going', '[Plans](/guides#plans)'));
    write('content/docs/guides/index.mdx', page('Guides', 'All guides', '<a href="/openapi.yaml">Spec</a>'));
    write('content/docs/meta.json', JSON.stringify({ pages: ['---Intro---', 'index', 'quickstart', 'guides'] }));
    write('public/openapi.yaml', 'openapi: 3.1.0\n');

    expect(validateDocsDirectory(docsDir)).toEqual({ errors: [], pageCount: 3, linkCount: 3 });
  });

  it('reports a missing docs directory', () => {
    const missing = path.join(root, 'nope');
    expect(validateDocsDirectory(missing)).toEqual({
      errors: [`Docs directory not found: ${missing}`],
      pageCount: 0,
      linkCount: 0,
    });
  });

  it('reports missing or empty frontmatter fields', () => {
    write('content/docs/no-frontmatter.mdx', '# Hello\n');
    write('content/docs/empty-title.mdx', page('""', 'Fine'));

    const { errors } = validateDocsDirectory(docsDir);
    expect(errors).toContain('no-frontmatter.mdx is missing a non-empty frontmatter `title`');
    expect(errors).toContain('no-frontmatter.mdx is missing a non-empty frontmatter `description`');
    expect(errors).toContain('empty-title.mdx is missing a non-empty frontmatter `title`');
    expect(errors).toHaveLength(3);
  });

  it('reports broken internal links in markdown and href attributes', () => {
    write('content/docs/a.mdx', page('A', 'A', '[Gone](/gone#x)\n\n<a href="/also-gone">x</a>'));

    expect(validateDocsDirectory(docsDir).errors).toEqual([
      'a.mdx contains broken internal link "/gone"',
      'a.mdx contains broken internal link "/also-gone"',
    ]);
  });

  it('ignores links inside fenced code blocks and external links', () => {
    write(
      'content/docs/a.mdx',
      page('A', 'A', '```md\n[Example](/not-a-page)\n```\n\n[External](https://example.com/x)'),
    );

    expect(validateDocsDirectory(docsDir)).toMatchObject({ errors: [], linkCount: 0 });
  });

  it('reports meta.json entries that point at missing pages or folders', () => {
    write('content/docs/real.mdx', page());
    write('content/docs/meta.json', JSON.stringify({ pages: ['real', 'ghost', '...missing-dir'] }));

    expect(validateDocsDirectory(docsDir).errors).toEqual([
      'meta.json references missing page "ghost"',
      'meta.json references missing folder "...missing-dir"',
    ]);
  });

  it('reports invalid JSON in meta.json', () => {
    write('content/docs/meta.json', '{ pages: [');

    const { errors } = validateDocsDirectory(docsDir);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^Invalid JSON in meta\.json: /);
  });
});

describe('repository docs', () => {
  it('have valid frontmatter, navigation and internal links', () => {
    const result = validateDocsDirectory(path.join(__dirname, '..', 'content', 'docs'));
    expect(result.errors).toEqual([]);
    expect(result.pageCount).toBeGreaterThan(0);
  });
});
