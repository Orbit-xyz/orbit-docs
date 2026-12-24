import { describe, expect, it } from 'vitest';
import { extractExternalLinks } from './external-links';

describe('extractExternalLinks', () => {
  it('finds Markdown and href links once each, without fragments', () => {
    const content = '[a](https://a.test/x#one) [`b`](https://a.test/x#two) <a href="https://b.test">b</a> [in](/docs)';
    expect(extractExternalLinks(content)).toEqual(['https://a.test/x', 'https://b.test']);
  });

  it('ignores code and local servers', () => {
    const content = '```md\n[a](https://code.test)\n```\n`[b](https://inline.test)` [c](http://localhost:3000)';
    expect(extractExternalLinks(content)).toEqual([]);
  });
});
