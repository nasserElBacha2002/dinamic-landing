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
let lastGtmPath = '';
let lastGa4Path = '';

function routeKey(pathname: string, search: string): string {
  return buildMeasurementPagePath(pathname, search);
}

function pushGtmView(pathname: string, search: string, title: string): void {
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
}

function withFirstTouch(pathname: string, search: string): string {
  const attribution = captureAttribution(pathname, search);
  const query = new URLSearchParams(sanitizeSearchForMeasurement(search));
  for (const key of CAMPAIGN_KEYS) {
    const value = attribution?.[key];
    if (value && !query.has(key)) query.set(key, value);
  }
  return query.toString();
}

/** La clave es la ruta real sanitizada, sin hash ni parámetros de atribución recuperados. */
export function pushSpaPageView(pathname: string, search: string, title: string, accepted: boolean): void {
  if (!shouldEmitCommercialMeasurementEvents()) return;
  const key = routeKey(pathname, search);
  if (isGa4Enabled() && key !== lastGa4Path) {
    // En advanced la primera vista puede preceder a la aceptación. No repetirla al cambiar de elección.
    const query = lastGa4Path ? search : withFirstTouch(pathname, search);
    pushGa4PageView(routeKey(pathname, query), title, buildMeasurementPageLocation(pathname, query));
    lastGa4Path = key;
  }
  if (!accepted || !isGtmEnabled() || key === lastGtmPath) return;
  try {
    pushGtmView(pathname, search, title);
    lastGtmPath = key;
  } catch {
    // noop
  }
}

/** After measurement is revoked: allow a new page view when consent is granted again (current route only). */
export function onMeasurementConsentRevokedForPageViews(): void {
  lastGtmPath = '';
}

/** When measurement is granted: measure the current page once (no replay of past routes). */
export function onMeasurementConsentGrantedForPageViews(pathname: string, search: string, title: string): void {
  lastGtmPath = routeKey(pathname, search);
  if (!shouldEmitCommercialMeasurementEvents()) return;
  try {
    pushGtmView(pathname, withFirstTouch(pathname, search), title || resolveBlogMeasurementPageTitle(pathname));
  } catch {
    // Measurement remains best-effort.
  }
}

export function resetSpaPageViewDedupeForTests(): void {
  lastGa4Path = '';
  lastGtmPath = '';
}