import { resolveMeasurementPageTitle as resolveBlogMeasurementPageTitle } from '@/content/blog/measurementRoutes';
import { captureAttribution } from '@/lib/analytics/attribution';
import { CAMPAIGN_KEYS } from '../../../server/attribution.js';
import { isGa4Enabled, pushGa4PageView } from '@/lib/analytics/ga4';
import { shouldEmitCommercialMeasurementEvents } from '@/lib/analytics/consentPolicy';
import { isGtmEnabled } from '@/lib/analytics/gtm';
import {
  buildMeasurementPageLocation,
  buildMeasurementPagePath,
  sanitizeSearchForMeasurement,
} from '@/lib/analytics/measurementUrlSanitization';

export { resolveMeasurementPageTitle } from '@/content/blog/measurementRoutes';

/** Last reported route (no hash): pathname + sanitized query. */
let lastReportedPath = '';

function routeKey(pathname: string, search: string): string {
  return buildMeasurementPagePath(pathname, search);
}

function pushEvent(pathname: string, search: string, title: string): void {
  const pagePath = routeKey(pathname, search);
  const pageLocation = buildMeasurementPageLocation(pathname, search);
  if (isGtmEnabled()) {
    window.dataLayer = window.dataLayer || [];
    (window.dataLayer as Record<string, unknown>[]).push({
      event: 'spa_page_view',
      page_path: pagePath,
      page_title: title,
      page_location: pageLocation,
    });
  }
  pushGa4PageView(pagePath, title, pageLocation);
}

/**
 * Page view SPA: ignores hash-only changes (`#contacto`).
 * Once per pathname + query (sanitized) combination while consent is granted.
 */
export function pushSpaPageView(pathname: string, search: string, title: string): void {
  if (!shouldEmitCommercialMeasurementEvents()) return;
  if (!isGtmEnabled() && !isGa4Enabled()) return;
  const key = routeKey(pathname, search);
  if (key === lastReportedPath) return;
  try {
    pushEvent(pathname, search, title);
    lastReportedPath = key;
  } catch {
    // noop
  }
}

/** After measurement is revoked: allow a new page view when consent is granted again (current route only). */
export function onMeasurementConsentRevokedForPageViews(): void {
  lastReportedPath = '';
}

/** When measurement is granted: measure the current page once (no replay of past routes). */
export function onMeasurementConsentGrantedForPageViews(pathname: string, search: string, title: string): void {
  const attribution = captureAttribution(pathname, search);
  const query = new URLSearchParams(sanitizeSearchForMeasurement(search));
  for (const key of CAMPAIGN_KEYS) {
    const value = attribution?.[key];
    if (value && !query.has(key)) query.set(key, value);
  }
  lastReportedPath = routeKey(pathname, search);
  if (!shouldEmitCommercialMeasurementEvents()) return;
  try {
    pushEvent(pathname, query.toString(), title || resolveBlogMeasurementPageTitle(pathname));
  } catch {
    // Measurement remains best-effort.
  }
}

export function resetSpaPageViewDedupeForTests(): void {
  lastReportedPath = '';
}