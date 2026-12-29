/**
 * Snippet GA4 directo (G-F8CLYE6SGM) en el <head> de build.
 * Usa ga4Gtag y ga4DataLayer para aislar los eventos de los triggers de GTM; va después de restore y antes de gtm.js.
 * La cola propia necesita js. Desactivar la vista automática antes de iniciarla y también en config.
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

export function buildGa4ConfigSnippet(measurementId: string): string {
  const id = escapeGa4Id(measurementId);
  return `<!-- Google Analytics 4 (Dinamic Systems) -->
<script id="ds-ga4-config">
  ga4Gtag('set', 'send_page_view', false);
  ga4Gtag('js', new Date());
  ga4Gtag('config', '${id}', { send_page_view: false });
</script>
<!-- End Google Analytics 4 -->`;
}

export function buildGa4HeadSnippet(measurementId: string): string {
  const id = escapeGa4Id(measurementId);
  return `${buildGa4ConfigSnippet(measurementId)}
<script async src="https://www.googletagmanager.com/gtag/js?id=${id}&l=ga4DataLayer"></script>`;
}

export { GA4_PRODUCTION_MEASUREMENT_ID };
