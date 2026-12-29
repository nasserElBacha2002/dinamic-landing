/**
 * Client-only analytics helpers. No PII / form free-text.
 * GTM: HTML en build de producción + `dataLayer` (Consent Mode con analítica habilitada y publicidad denegada por defecto).
 * GA4 (`G-F8CLYE6SGM`) vía snippet en build + `spaPageView.ts`. `VITE_ANALYTICS_PROVIDER=gtag` sigue bloqueado.
 */
import { pushGtmCustomEvent } from '@/lib/analytics/gtm';

export type AnalyticsEventName =
  | 'contact_form_started'
  | 'contact_form_submitted'
  | 'contact_form_success'
  | 'contact_form_error'
  | 'contact_email_clicked'
  | 'contact_phone_clicked'
  | 'service_cta_clicked'
  | 'case_study_clicked'
  | 'resource_to_service_clicked';

export type AnalyticsProvider = 'none' | 'plausible';

function readProvider(): AnalyticsProvider {
  const raw = (import.meta.env.VITE_ANALYTICS_PROVIDER as string | undefined)?.toLowerCase()?.trim();
  if (!raw || raw === 'none') return 'none';
  if (raw === 'plausible') return 'plausible';
  if (raw === 'gtag') {
    if (typeof console !== 'undefined') {
      console.warn(
        '[analytics] VITE_ANALYTICS_PROVIDER=gtag is blocked until a consent manager is implemented. No scripts loaded.',
      );
    }
    return 'none';
  }
  if (typeof console !== 'undefined') {
    console.warn(`[analytics] Unknown VITE_ANALYTICS_PROVIDER="${raw}". Using none.`);
  }
  return 'none';
}

export function getAnalyticsProvider(): AnalyticsProvider {
  return readProvider();
}

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Record<string, string> }) => void;
  }
}

/** Never pass email, phone, names, or free-text message content. */
export function trackEvent(name: AnalyticsEventName, props?: Record<string, string>): void {
  if (typeof window === 'undefined') return;

  try {
    pushGtmCustomEvent(name, props);
    const provider = readProvider();
    if (provider === 'plausible' && typeof window.plausible === 'function') {
      window.plausible(name, props ? { props } : undefined);
    }
  } catch {
    // Never break UX for analytics failures
  }
}
