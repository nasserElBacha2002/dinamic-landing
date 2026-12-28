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
import { BLOG_INDEX_PATH } from '@/content/blog/constants';
import { getPublishedBlogPostBySlug, getPublishedBlogPosts } from '@/content/blog/registry';
import { buildBlogIndexPageSeo, buildBlogPostPageSeo } from '@/content/blog/seo';
import { getRouteByPath } from '@/routes';

/** Alineado con `NotFoundPage` / `SeoHead` para mediciones en rutas no publicadas. */
const NOT_FOUND_MEASUREMENT_PAGE_TITLE = 'Página no encontrada | Dinamic Systems';

/**
 * Título de medición para la ruta actual (misma fuente que `toPageSeo` → `SeoHead`).
 * No usa `document.title`: el tracker SPA puede ejecutarse antes de que `SeoHead` actualice el head.
 */
export function resolveMeasurementPageTitle(pathname: string): string {
  const route = getRouteByPath(pathname);
  if (route) return route.seo.title;
  const normalized = pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (normalized === BLOG_INDEX_PATH) {
    return buildBlogIndexPageSeo(getPublishedBlogPosts()).title;
  }
  const blogSlug = normalized.match(/^\/blog\/([^/]+)$/)?.[1];
  if (blogSlug) {
    const post = getPublishedBlogPostBySlug(blogSlug);
    if (post) return buildBlogPostPageSeo(post).title;
  }
  return NOT_FOUND_MEASUREMENT_PAGE_TITLE;
}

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
  const attribution = captureAttribution(pathname, search);
  const query = new URLSearchParams(sanitizeSearchForMeasurement(search));
  for (const key of CAMPAIGN_KEYS) {
    const value = attribution?.[key];
    if (value && !query.has(key)) query.set(key, value);
  }
  lastReportedPath = routeKey(pathname, search);
  if (!shouldEmitCommercialMeasurementEvents()) return;
  try {
    pushEvent(pathname, query.toString(), title);
  } catch {
    // Measurement remains best-effort.
  }
}

export function resetSpaPageViewDedupeForTests(): void {
  lastReportedPath = '';
}