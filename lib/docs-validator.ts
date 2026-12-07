import fs from 'node:fs';
import path from 'node:path';
import { load as loadYaml } from 'js-yaml';

export interface DocsValidationResult {
  errors: string[];
  pageCount: number;
  linkCount: number;
}

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function routeForMdxFile(docsDir: string, filePath: string): string {
  const rel = path.relative(docsDir, filePath).replace(/\\/g, '/').replace(/\.mdx$/, '');
  if (rel === 'index') return '/';
  if (rel.endsWith('/index')) return `/${rel.slice(0, -'/index'.length)}`;
  return `/${rel}`;
}

function parseFrontmatter(content: string): { title?: unknown; description?: unknown } | null {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const parsed = loadYaml(match[1]);
  if (!parsed || typeof parsed !== 'object') return null;
  return parsed as { title?: unknown; description?: unknown };
}

function stripFencedCodeBlocks(content: string): string {
  return content.replace(/```[\s\S]*?```/g, '');
}

/**
 * Validates MDX frontmatter, `meta.json` navigation entries, and internal links
 * across `content/docs/`.
 */
export function validateDocsDirectory(
  docsDir: string = path.join(process.cwd(), 'content', 'docs'),
): DocsValidationResult {
  const errors: string[] = [];
  if (!fs.existsSync(docsDir)) {
    return { errors: [`Docs directory not found: ${docsDir}`], pageCount: 0, linkCount: 0 };
  }

  const allFiles = walkFiles(docsDir);
  const mdxFiles = allFiles.filter((f) => f.endsWith('.mdx'));
  const metaFiles = allFiles.filter((f) => path.basename(f) === 'meta.json');

  const validRoutes = new Set<string>(mdxFiles.map((f) => routeForMdxFile(docsDir, f)));
  // Also allow linking to static assets under public/ when referenced by path.
  const publicDir = path.join(path.dirname(path.dirname(docsDir)), 'public');
  if (fs.existsSync(publicDir)) {
    for (const file of walkFiles(publicDir)) {
      const rel = `/${path.relative(publicDir, file).replace(/\\/g, '/')}`;
      validRoutes.add(rel);
    }
  }

  for (const metaPath of metaFiles) {
    const dir = path.dirname(metaPath);
    const relMeta = path.relative(docsDir, metaPath);
    let parsed: { pages?: unknown };
    try {
      parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch (err) {
      errors.push(`Invalid JSON in ${relMeta}: ${(err as Error).message}`);
      continue;
    }

    if (!Array.isArray(parsed.pages)) continue;
    for (const entry of parsed.pages) {
      if (typeof entry !== 'string') continue;
      if (entry.startsWith('---') && entry.endsWith('---')) continue;

      if (entry.startsWith('...')) {
        const subDir = path.join(dir, entry.slice(3));
        if (!fs.existsSync(subDir) || !fs.statSync(subDir).isDirectory()) {
          errors.push(`${relMeta} references missing folder "${entry}"`);
        }
      } else {
        const pageFile = path.join(dir, `${entry}.mdx`);
        const indexFile = path.join(dir, entry, 'index.mdx');
        if (!fs.existsSync(pageFile) && !fs.existsSync(indexFile)) {
          errors.push(`${relMeta} references missing page "${entry}"`);
        }
      }
    }
  }

  let linkCount = 0;
  for (const mdxPath of mdxFiles) {
    const relPath = path.relative(docsDir, mdxPath);
    const content = fs.readFileSync(mdxPath, 'utf8');
    const fm = parseFrontmatter(content);

    if (!fm || typeof fm.title !== 'string' || !fm.title.trim()) {
      errors.push(`${relPath} is missing a non-empty frontmatter \`title\``);
    }
    if (!fm || typeof fm.description !== 'string' || !fm.description.trim()) {
      errors.push(`${relPath} is missing a non-empty frontmatter \`description\``);
    }

    const stripped = stripFencedCodeBlocks(content);
    const linkMatches = [
      ...stripped.matchAll(/\[[^\]]+\]\((\/[^)\s#]+)(?:#[^)\s]*)?\)/g),
      ...stripped.matchAll(/href=["'](\/[^"'\s#]+)(?:#[^"'\s]*)?["']/g),
    ];

    for (const match of linkMatches) {
      const target = match[1];
      linkCount += 1;
      if (!validRoutes.has(target)) {
        errors.push(`${relPath} contains broken internal link "${target}"`);
      }
    }
  }

  return { errors, pageCount: mdxFiles.length, linkCount };
}
