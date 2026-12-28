export const CAMPAIGN_KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'gbraid', 'wbraid',
] as const;

type CampaignKey = (typeof CAMPAIGN_KEYS)[number];
export type Attribution = Partial<Record<CampaignKey | 'landing_page', string>>;

const BLOG_POST_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SITE_PATH_SEGMENT = /^[a-z][a-z0-9-]*$/;

function normalizeLandingPath(path: string): string {
  const base = path.split('?')[0];
  if (base === '/') return '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

/** Published site paths plus blog slugs that may start with a digit (e.g. `/blog/5-errores`). */
export function isValidLandingPagePath(path: string): boolean {
  const p = normalizeLandingPath(path);
  if (p === '/') return true;
  if (p === '/blog') return true;
  const blogPost = p.match(/^\/blog\/([^/]+)$/);
  if (blogPost && BLOG_POST_SLUG.test(blogPost[1]!)) return true;
  const segments = p.split('/').filter(Boolean);
  if (segments.length === 0) return false;
  return segments.every((segment) => SITE_PATH_SEGMENT.test(segment));
}

export function isSensitiveValue(value: string): boolean {
  const email = /[^\s@]+@[^\s@]+\.[^\s@]+/i;
  const phone = /(?:^|[^\p{L}\d])\+?\d[\d\s().-]{7,}\d(?:$|[^\p{L}\d])/u;
  const sensitive = (text: string) => email.test(text) || phone.test(text);
  if (sensitive(value)) return true;
  try {
    return sensitive(decodeURIComponent(value));
  } catch {
    return false;
  }
}

export function cleanCampaignValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  const clean = value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
  if (clean && !isSensitiveValue(clean)) return clean.slice(0, 200);
}

export function sanitizeAttribution(input: Record<string, unknown>): Attribution | undefined {
  const result: Attribution = {};
  const query = new URLSearchParams();
  for (const key of CAMPAIGN_KEYS) {
    const value = cleanCampaignValue(input[key]);
    if (value) {
      result[key] = value;
      query.set(key, value);
    }
  }
  if (!query.size) return;

  if (typeof input.landing_page === 'string') {
    const path = input.landing_page.split('?')[0]!;
    if (isValidLandingPagePath(path) && !isSensitiveValue(path)) {
      const landing = `${path}?${query}`;
      if (landing.length <= 500) result.landing_page = landing;
      else if (path.length <= 500) result.landing_page = path;
    }
  }
  return result;
}