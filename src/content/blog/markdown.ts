import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/**
 * Supported Markdown subset (GFM where noted):
 * - Paragraphs, emphasis, lists, blockquotes, horizontal rules, fenced code
 * - ##–#### headings (`#` in source is downgraded to h2)
 * - Links: `https://`, `http://`, `mailto:`, site-relative `/…` (no `//` or `\`)
 * - Images: `https://` or root-relative `/…` only, with required alt text
 * - GFM tables
 * - No raw HTML, iframes, or javascript: URLs in output
 */

export function isSafeMarkdownResourceUrl(href: string, opts: { allowMailto?: boolean } = {}): boolean {
  const value = href.trim();
  if (!value || value.includes('\\') || value.startsWith('//')) return false;
  if (value.includes('..')) return false;
  if (opts.allowMailto && /^mailto:/i.test(value)) {
    return /^mailto:[^\s<>"']+$/i.test(value);
  }
  if (/^https:\/\//i.test(value)) {
    return /^https:\/\/[^\s<>"']+$/i.test(value);
  }
  if (/^http:\/\//i.test(value)) {
    return /^http:\/\/[^\s<>"']+$/i.test(value);
  }
  if (value.startsWith('/')) {
    return /^\/[^\s<>"']+$/i.test(value);
  }
  return false;
}

const renderer = new marked.Renderer();
renderer.heading = function (token) {
  const level = token.depth === 1 ? 2 : Math.min(token.depth, 4);
  const text = this.parser.parseInline(token.tokens);
  return `<h${level}>${text}</h${level}>\n`;
};

marked.use({ renderer, gfm: true, breaks: false });

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'h2',
    'h3',
    'h4',
    'strong',
    'em',
    'ul',
    'ol',
    'li',
    'blockquote',
    'a',
    'code',
    'pre',
    'hr',
    'img',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'title'],
    th: ['align'],
    td: ['align'],
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesByTag: {
    img: ['https', 'http'],
  },
  transformTags: {
    a: (_tag, attribs) => {
      const href = (attribs.href ?? '').trim();
      if (!isSafeMarkdownResourceUrl(href, { allowMailto: true })) {
        return { tagName: 'span', attribs: {} };
      }
      const isExternal = /^https?:\/\//i.test(href);
      const isHttp = /^http:\/\//i.test(href);
      const next: Record<string, string> = { href };
      if (attribs.title) next.title = attribs.title;
      if (isExternal) {
        next.rel = 'noopener noreferrer';
        next.target = '_blank';
      }
      if (isHttp) {
        next.rel = 'noopener noreferrer nofollow';
        next.target = '_blank';
      }
      return { tagName: 'a', attribs: next };
    },
    img: (_tag, attribs) => {
      const src = (attribs.src ?? '').trim();
      const alt = (attribs.alt ?? '').trim();
      if (!alt || !isSafeMarkdownResourceUrl(src) || /^http:\/\//i.test(src)) {
        return { tagName: 'span', attribs: {} };
      }
      const next: Record<string, string> = { src, alt };
      if (attribs.title) next.title = attribs.title;
      return { tagName: 'img', attribs: next };
    },
  },
};

export function markdownToSafeHtml(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) return '';
  const raw = marked.parse(trimmed, { async: false }) as string;
  return sanitizeHtml(raw, SANITIZE_OPTIONS).trim();
}