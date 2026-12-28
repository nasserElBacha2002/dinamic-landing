import { CAMPAIGN_KEYS, sanitizeAttribution, type Attribution } from '../../../server/attribution.js';
import { resolveAnalyticsPagePath } from '@/content/blog/measurementRoutes';

const STORAGE_KEY = 'ds_attribution';
const NO_CAMPAIGN = 'direct';
let firstTouch: Attribution | null | undefined;

export function captureAttribution(pathname: string, search: string): Attribution | undefined {
  if (typeof window === 'undefined') return;
  if (firstTouch !== undefined) return firstTouch ?? undefined;

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw === NO_CAMPAIGN) {
      firstTouch = null;
      return;
    }
    const stored = JSON.parse(raw ?? 'null');
    if (stored && typeof stored === 'object') firstTouch = sanitizeAttribution(stored);
  } catch {
    // Fall back to the current URL and in-memory storage.
  }
  if (firstTouch) return firstTouch;

  const params = new URLSearchParams(search);
  firstTouch = sanitizeAttribution({
    ...Object.fromEntries(CAMPAIGN_KEYS.map((key) => [key, params.get(key)])),
    landing_page: resolveAnalyticsPagePath(pathname),
  }) ?? null;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, firstTouch ? JSON.stringify(firstTouch) : NO_CAMPAIGN);
  } catch {
    // The first touch remains available in memory.
  }
  return firstTouch ?? undefined;
}
