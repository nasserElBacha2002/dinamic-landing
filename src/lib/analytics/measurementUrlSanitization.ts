import { cleanCampaignValue } from '../../../server/attribution.js';

/** Parámetros de atribución permitidos en mediciones (minúsculas). */
const ALLOWED_QUERY_KEYS = new Set([
  'gclid',
  'gclsrc',
  'dclid',
  'wbraid',
  'gbraid',
  'fbclid',
  'msclkid',
  'gad_source',
  'gad_campaignid',
  'utm_id',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
]);

const SENSITIVE_KEY = /^(email|e-?mail|mail|phone|tel|mobile|nombre|name|firstname|lastname|full_name|user|username|address|dni|cuil|cuit)$/i;

function isAllowedKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (SENSITIVE_KEY.test(lower)) return false;
  return ALLOWED_QUERY_KEYS.has(lower);
}

/**
 * Query string seguro para `page_path` / `page_location` en eventos de medición.
 * No altera `window.location` ni la navegación.
 */
export function sanitizeSearchForMeasurement(search: string): string {
  if (!search || search === '?') return '';
  const raw = search.startsWith('?') ? search.slice(1) : search;
  if (!raw.trim()) return '';
  const params = new URLSearchParams(raw);
  const safe = new URLSearchParams();
  for (const [key, value] of params) {
    if (!isAllowedKey(key)) continue;
    const clean = cleanCampaignValue(value);
    if (clean) safe.set(key.toLowerCase(), clean);
  }
  const out = safe.toString();
  return out ? `?${out}` : '';
}

export function buildMeasurementPagePath(pathname: string, search: string): string {
  const safeSearch = sanitizeSearchForMeasurement(search);
  return `${pathname}${safeSearch}`;
}

export function buildMeasurementPageLocation(pathname: string, search: string): string {
  if (typeof window === 'undefined') return buildMeasurementPagePath(pathname, search);
  return `${window.location.origin}${buildMeasurementPagePath(pathname, search)}`;
}