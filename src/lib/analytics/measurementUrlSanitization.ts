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

const EMAIL_IN_VALUE = /[^\s@]+@[^\s@]+\.[^\s@]+/i;
const PHONEISH_VALUE = /^\+?\d[\d\s().-]{7,}\d$/;

function isAllowedKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (SENSITIVE_KEY.test(lower)) return false;
  return ALLOWED_QUERY_KEYS.has(lower);
}

function isSensitiveValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (EMAIL_IN_VALUE.test(trimmed)) return true;
  try {
    const decoded = decodeURIComponent(trimmed);
    if (EMAIL_IN_VALUE.test(decoded)) return true;
  } catch {
    // malformed encoding
  }
  if (PHONEISH_VALUE.test(trimmed)) return true;
  return false;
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
    if (isSensitiveValue(value)) continue;
    safe.set(key, value);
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