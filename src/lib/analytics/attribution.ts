import { CAMPAIGN_KEYS, sanitizeAttribution, type Attribution } from '../../../server/attribution.js';
import { getRouteByPath } from '@/routes';

const STORAGE_KEY = 'ds_attribution';
let firstTouch: Attribution | undefined;

export function captureAttribution(pathname: string, search: string): Attribution | undefined {
  if (typeof window === 'undefined') return;
  if (firstTouch) return firstTouch;

  try {
    const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored && typeof stored === 'object') firstTouch = sanitizeAttribution(stored);
  } catch {
    // Fall back to the current URL and in-memory storage.
  }
  if (firstTouch) return firstTouch;

  const params = new URLSearchParams(search);
  firstTouch = sanitizeAttribution({
    ...Object.fromEntries(CAMPAIGN_KEYS.map((key) => [key, params.get(key)])),
    landing_page: getRouteByPath(pathname)?.path,
  });
  if (firstTouch) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(firstTouch));
    } catch {
      // Attribution remains available in memory.
    }
  }
  return firstTouch;
}
