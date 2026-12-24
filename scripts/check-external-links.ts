/**
 * Requests every external link in the docs, README and CONTRIBUTING.
 *
 * Fails on 404, 410 and hosts that do not resolve. Other failures, such as a
 * site that blocks automated requests, are printed as warnings.
 */
import fs from 'node:fs';
import path from 'node:path';
import { extractExternalLinks } from '../lib/external-links.ts';

const pages = fs
  .readdirSync('content/docs', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.mdx'))
  .map((file) => path.join('content/docs', file));

const usedBy = new Map<string, string[]>();
for (const file of ['README.md', 'CONTRIBUTING.md', ...pages]) {
  for (const link of extractExternalLinks(fs.readFileSync(file, 'utf8'))) {
    usedBy.set(link, [...(usedBy.get(link) ?? []), file]);
  }
}

type Result = { link: string; level: 'ok' | 'warning' | 'broken'; detail: string };

async function check(link: string): Promise<Result> {
  let detail = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(link, {
        headers: { 'User-Agent': 'docs-link-checker' },
        signal: AbortSignal.timeout(10_000),
      });
      await response.body?.cancel();
      if (response.ok) return { link, level: 'ok', detail: '' };
      detail = `HTTP ${response.status}`;
      if (response.status === 404 || response.status === 410) return { link, level: 'broken', detail };
    } catch (error) {
      const cause = (error as { cause?: { code?: string } }).cause;
      detail = cause?.code ?? (error as Error).name;
      if (detail === 'ENOTFOUND') return { link, level: 'broken', detail };
    }
  }
  return { link, level: 'warning', detail };
}

const queue = [...usedBy.keys()];
const results: Result[] = [];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let link = queue.shift(); link; link = queue.shift()) results.push(await check(link));
  }),
);

for (const { link, level, detail } of results.filter((result) => result.level !== 'ok')) {
  console.log(`${level}: ${link} (${detail})\n    in ${usedBy.get(link)?.join(', ')}`);
}
const broken = results.filter((result) => result.level === 'broken').length;
console.log(`Checked ${results.length} external links, ${broken} broken`);
if (broken > 0) process.exitCode = 1;
