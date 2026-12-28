import { ADS_CONVERSIONS } from '@/lib/analytics/conversionConfig';
import { shouldEmitCommercialMeasurementEvents } from '@/lib/analytics/consentPolicy';
import { pushGa4Event } from '@/lib/analytics/ga4';
import { isGtmEnabled } from '@/lib/analytics/gtm';
import { resolveAnalyticsPagePath } from '@/content/blog/measurementRoutes';

export function measureContactClick(event: MouseEvent): void {
  try {
    if (!(event.target instanceof Element) || !shouldEmitCommercialMeasurementEvents()) return;
    const link = event.target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    const phone = link.protocol === 'tel:';
    const whatsapp = link.protocol === 'https:' &&
      (link.hostname === 'wa.me' || link.hostname === 'api.whatsapp.com');
    if (!phone && !whatsapp) return;

    pushGa4Event(phone ? 'phone_click' : 'whatsapp_click', {
      brand: 'systems',
      page_path: resolveAnalyticsPagePath(window.location.pathname),
      cta_location: link.dataset.ctaLocation ?? (link.closest('footer') ? 'footer' : 'form'),
    });
    if (isGtmEnabled()) {
      const { sendTo, value, currency } = phone ? ADS_CONVERSIONS.phoneClick : ADS_CONVERSIONS.whatsappClick;
      window.gtag?.('event', 'conversion', { send_to: sendTo, value, currency });
    }
  } catch {
    // Navigation must work even if measurement fails.
  }
}
