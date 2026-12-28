import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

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
  ],
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  transformTags: {
    a: (_tag, attribs) => {
      const href = attribs.href ?? '';
      const isExternal = /^https?:\/\//i.test(href);
      return {
        tagName: 'a',
        attribs: {
          ...attribs,
          ...(isExternal ? { rel: 'noopener noreferrer', target: '_blank' } : {}),
        },
      };
    },
  },
};

marked.setOptions({
  gfm: true,
  breaks: false,
});

export function markdownToSafeHtml(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) return '';
  const raw = marked.parse(trimmed, { async: false }) as string;
  return sanitizeHtml(raw, SANITIZE_OPTIONS).trim();
}