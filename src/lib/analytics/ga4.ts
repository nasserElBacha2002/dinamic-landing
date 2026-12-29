import { shouldEmitCommercialMeasurementEvents } from '@/lib/analytics/consentPolicy';
import { resolveGa4MeasurementId } from '@/lib/analytics/ga4Snippets';

export function getGa4MeasurementId(): string | undefined {
  return resolveGa4MeasurementId(import.meta.env.MODE, import.meta.env as Record<string, string | undefined>);
}

export function isGa4Enabled(): boolean {
  return Boolean(getGa4MeasurementId());
}

export function pushGa4Event(event: string, parameters: Record<string, unknown>): boolean {
  const measurementId = getGa4MeasurementId();
  if (!measurementId || !shouldEmitCommercialMeasurementEvents() || typeof window === 'undefined' || typeof window.ga4Gtag !== 'function') return false;
  try {
    window.ga4Gtag('event', event, { ...parameters, send_to: measurementId });
    return true;
  } catch {
    return false;
  }
}

/** Envía `page_view` estándar a GA4 (sin PII; paths ya sanitizados). */
export function pushGa4PageView(pagePath: string, pageTitle: string, pageLocation: string): void {
  if (!isGa4Enabled() || !shouldEmitCommercialMeasurementEvents()) return;
  if (typeof window === 'undefined' || typeof window.ga4Gtag !== 'function') return;
  try {
    // gtag incluye `dt` desde `document.title` en los hits collect; alinear antes del evento SPA.
    if (document.title !== pageTitle) {
      document.title = pageTitle;
    }
    pushGa4Event('page_view', {
      page_path: pagePath,
      page_title: pageTitle,
      page_location: pageLocation,
    });
  } catch {
    // noop
  }
}