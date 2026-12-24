/** Collect external URLs from Markdown links and `href` attributes, ignoring code. */
export function extractExternalLinks(content: string): string[] {
  const prose = content.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '``');
  const links = [
    ...prose.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g),
    ...prose.matchAll(/href=["'](https?:\/\/[^"'\s]+)["']/g),
  ].map((match) => match[1].replace(/#.*$/, ''));
  return [...new Set(links)].filter((link) => !['localhost', '127.0.0.1'].includes(new URL(link).hostname));
}
