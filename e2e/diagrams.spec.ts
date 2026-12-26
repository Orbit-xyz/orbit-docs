import fs from 'node:fs';
import { expect, test } from '@playwright/test';

const root = 'content/docs';
const pages = fs
  .readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.mdx'))
  .map((file) => ({ file, text: fs.readFileSync(`${root}/${file}`, 'utf8') }))
  .map(({ file, text }) => ({
    path: `/${file.replace(/\.mdx$/, '').replace(/(^|\/)index$/, '')}`,
    diagrams: text.match(/^```mermaid|<Mermaid /gm)?.length ?? 0,
  }))
  .filter(({ diagrams }) => diagrams > 0);

for (const { path, diagrams } of pages) {
  test(`${path} draws its diagrams`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('svg[aria-roledescription]:not([aria-roledescription="error"])')).toHaveCount(diagrams);
  });
}
