export const CAMPAIGN_KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'gbraid', 'wbraid',
] as const;

type CampaignKey = (typeof CAMPAIGN_KEYS)[number];
export type Attribution = Partial<Record<CampaignKey | 'landing_page', string>>;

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
    const path = input.landing_page.split('?')[0];
    if (/^\/(?:[a-z][a-z0-9-]*\/)*[a-z][a-z0-9-]*\/?$|^\/$/.test(path) && !isSensitiveValue(path)) {
      const landing = `${path}?${query}`;
      if (landing.length <= 500) result.landing_page = landing;
      else if (path.length <= 500) result.landing_page = path;
    }
  }
  return result;
}
