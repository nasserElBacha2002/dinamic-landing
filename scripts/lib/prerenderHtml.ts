/** Safe HTML assembly for prerender (replacement strings must not interpret `$` patterns). */
import { load } from 'cheerio';

export function applyPrerender(template: string, appHtml: string, headHtml: string): string {
  let html = template;
  html = html.replace(/<html\b[^>]*>/i, '<html lang="es">');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '');
  html = html.replace(/<\/head>/i, () => `    ${headHtml}\n  </head>`);
  if (!html.includes('id="root"')) {
    throw new Error('prerender: dist/index.html missing #root');
  }
  html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, () => `<div id="root">${appHtml}</div>`);
  return html;
}

/** Expected titles from content are plain text (whitespace + case normalization only). */
export function normalizeExpectedPlainText(text: string): string {
  if (text.length > 0 && !/\S/.test(text)) {
    throw new Error('prerender: expected title substring is empty after whitespace normalization');
  }
  return text.replace(/\s+/g, ' ').trim();
}

export function firstH1VisibleText(html: string): string {
  const $ = load(html);
  $('script, style').remove();
  return $('h1').first().text().replace(/\s+/g, ' ').trim();
}

export function htmlContainsVisibleSubstring(html: string, expectedPlainSubstring: string): boolean {
  const needle = normalizeExpectedPlainText(expectedPlainSubstring);
  if (!needle) return true;
  const hay = firstH1VisibleText(html).toLowerCase();
  return hay.includes(needle.toLowerCase());
}