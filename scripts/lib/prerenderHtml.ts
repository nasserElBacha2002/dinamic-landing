/** Safe HTML assembly for prerender (replacement strings must not interpret `$` patterns). */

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

export function visibleTextFromHtml(fragment: string): string {
  return fragment
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function htmlContainsVisibleSubstring(html: string, substring: string): boolean {
  if (!substring) return true;
  const hay = visibleTextFromHtml(html).toLowerCase();
  return hay.includes(substring.toLowerCase());
}