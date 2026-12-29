/**
 * DIN-692: difiere la descarga de gtag/js y gtm.js hasta window.load.
 * Consent default/restore y ga4Gtag config permanecen síncronos en <head>.
 * Reversible: volver a buildGa4HeadSnippet + loader GTM inline en gtmSnippets.ts.
 */

import { buildGa4ConfigSnippet } from './ga4Snippets';

function escapeGtmId(containerId: string): string {
  if (!/^GTM-[A-Z0-9]+$/i.test(containerId)) {
    throw new Error(`[gtm] invalid container id: ${containerId}`);
  }
  return containerId;
}

function escapeGa4Id(measurementId: string): string {
  if (!/^G-[A-Z0-9]+$/i.test(measurementId)) {
    throw new Error(`[ga4] invalid measurement id: ${measurementId}`);
  }
  return measurementId;
}

/** Carga gtag/js y gtm.js tras load (mantiene id ds-gtm-head y URLs en HTML para tests). */
export function buildDeferredMeasurementLoadSnippet(ga4MeasurementId: string, gtmContainerId: string): string {
  const ga4 = escapeGa4Id(ga4MeasurementId);
  const gtm = escapeGtmId(gtmContainerId);
  return `<!-- Google Tag Manager (deferred until load) -->
<script id="ds-gtm-head">(function(w,d,s,l,i,g){
  function loadTags(){
    if(w.__dsMeasurementTagsLoaded)return;
    w.__dsMeasurementTagsLoaded=true;
    var ga=d.createElement(s);ga.async=true;ga.src='https://www.googletagmanager.com/gtag/js?id=${ga4}&l=ga4DataLayer';
    var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(ga,f);
    w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
    var j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);
  }
  if(d.readyState==='complete')loadTags();
  else w.addEventListener('load',loadTags,{once:true});
})(window,document,'script','dataLayer','${gtm}');</script>
<!-- End Google Tag Manager -->`;
}

export function buildDeferredMeasurementHeadBlock(
  ga4MeasurementId: string,
  gtmContainerId: string,
): string {
  return `${buildGa4ConfigSnippet(ga4MeasurementId)}
${buildDeferredMeasurementLoadSnippet(ga4MeasurementId, gtmContainerId)}`;
}