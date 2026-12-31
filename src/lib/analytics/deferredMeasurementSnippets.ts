/**
 * DIN-692: difiere la descarga de gtag/js y gtm.js hasta window.load o interacción temprana.
 * gtm.start se encola al parsear el script (orden original de GTM), antes de la descarga.
 * Consent default/restore y ga4Gtag config permanecen síncronos en <head>.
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

/**
 * Carga gtag/js (opcional) y gtm.js tras load o interacción de consentimiento/contacto.
 * Mantiene id ds-gtm-head y las URLs en HTML para tests.
 */
export function buildDeferredMeasurementLoadSnippet(
  gtmContainerId: string,
  ga4MeasurementId?: string,
): string {
  const gtm = escapeGtmId(gtmContainerId);
  const ga4 = ga4MeasurementId ? escapeGa4Id(ga4MeasurementId) : '';
  const ga4Inject = ga4
    ? `var ga=d.createElement(s);ga.async=true;ga.src='https://www.googletagmanager.com/gtag/js?id=${ga4}&l=ga4DataLayer';f.parentNode.insertBefore(ga,f);`
    : '';

  return `<!-- Google Tag Manager (deferred load) -->
<script id="ds-gtm-head">(function(w,d,s,l,i){
  w[l]=w[l]||[];
  w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
  function loadTags(){
    if(w.__dsMeasurementTagsLoaded)return;
    w.__dsMeasurementTagsLoaded=true;
    var f=d.getElementsByTagName(s)[0];
    ${ga4Inject}
    var j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);
  }
  function earlyInteractionTarget(n){
    if(!n||!n.closest)return false;
    return Boolean(
      n.closest('.ds-cookie-consent')
      ||n.closest('[data-ds-cookie-panel]')
      ||n.closest('footer')
      ||n.closest('#contacto')
      ||n.closest('a[href=\"#contacto\"]')
      ||n.closest('a[href^=\"tel:\"]')
      ||n.closest('a[href^=\"https://wa.me/\"]')
      ||n.closest('a[href^=\"https://api.whatsapp.com/\"]')
    );
  }
  function armEarly(){
    d.addEventListener('click',function(e){
      if(earlyInteractionTarget(e.target)){loadTags();}
    },true);
  }
  armEarly();
  if(d.readyState==='complete')loadTags();
  else w.addEventListener('load',loadTags,{once:true});
})(window,document,'script','dataLayer','${gtm}');</script>
<!-- End Google Tag Manager -->`;
}

export function buildMeasurementTagsBlock(gtmContainerId: string, ga4MeasurementId?: string): string {
  const ga4Block = ga4MeasurementId ? `${buildGa4ConfigSnippet(ga4MeasurementId)}\n` : '';
  return `${ga4Block}${buildDeferredMeasurementLoadSnippet(gtmContainerId, ga4MeasurementId)}`;
}
