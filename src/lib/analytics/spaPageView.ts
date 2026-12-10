import { isGa4Enabled, pushGa4PageView } from '@/lib/analytics/ga4';
import { shouldEmitCommercialMeasurementEvents } from '@/lib/analytics/consentPolicy';
import { isGtmEnabled } from '@/lib/analytics/gtm';
import {
  buildMeasurementPageLocation,
  buildMeasurementPagePath,
} from '@/lib/analytics/measurementUrlSanitization';

/** Última ruta reportada (sin hash): pathname + query sanitizado. */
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
 * Page view SPA: ignora cambios solo de hash (`#contacto`).
 * Una vez por combinación pathname + query (sanitizado) mientras haya consentimiento.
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

/** Tras revocar medición: permite un nuevo page view al volver a conceder (solo ruta actual, sin replay). */
export function onMeasurementConsentRevokedForPageViews(): void {
  lastReportedPath = '';
}

/** Al conceder medición: medir la página actual una vez (sin rutas anteriores). */
export function onMeasurementConsentGrantedForPageViews(pathname: string, search: string, title: string): void {
  lastReportedPath = '';
  pushSpaPageView(pathname, search, title);
}

export function resetSpaPageViewDedupeForTests(): void {
  lastReportedPath = '';
}