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

export function normalizeComparableText(text: string): string {
  return load(`<div>${text}</div>`)('div').text().replace(/\s+/g, ' ').trim();
}

export function firstH1VisibleText(html: string): string {
  const $ = load(html);
  $('script, style').remove();
  return $('h1').first().text().replace(/\s+/g, ' ').trim();
}

export function htmlContainsVisibleSubstring(html: string, substring: string): boolean {
  if (!substring) return true;
  const hay = firstH1VisibleText(html).toLowerCase();
  const needle = normalizeComparableText(substring).toLowerCase();
  return hay.includes(needle);
}