/**
 * Snippet GA4 directo (G-F8CLYE6SGM) en el <head> de build.
 * Reutiliza `gtag` + dataLayer del bloque Consent Mode; va después de restore y antes de gtm.js.
 * `send_page_view: false` evita el page_view automático del config; los envía spaPageView.ts.
 */

import { GA4_MEASUREMENT_ID as GA4_PRODUCTION_MEASUREMENT_ID } from './conversionConfig';

export function resolveGa4MeasurementId(
  mode: string,
  env: Record<string, string | undefined>,
): string | undefined {
  const raw = env.VITE_GA4_MEASUREMENT_ID?.trim();
  if (raw === 'false' || raw === 'none' || raw === 'off' || raw === '0') return undefined;
  if (raw) return raw;
  if (mode === 'production') return GA4_PRODUCTION_MEASUREMENT_ID;
  return undefined;
}

function escapeGa4Id(measurementId: string): string {
  if (!/^G-[A-Z0-9]+$/i.test(measurementId)) {
    throw new Error(`[ga4] invalid measurement id: ${measurementId}`);
  }
  return measurementId;
}

export function buildGa4HeadSnippet(measurementId: string): string {
  const id = escapeGa4Id(measurementId);
  return `<!-- Google Analytics 4 (Dinamic Systems) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script id="ds-ga4-config">
  gtag('config', '${id}', { send_page_view: false });
</script>
<!-- End Google Analytics 4 -->`;
}

export { GA4_PRODUCTION_MEASUREMENT_ID };