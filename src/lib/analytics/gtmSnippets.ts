/**
 * Único bloque de Consent Mode v2 + GTM (inyección en el HTML de build).
 * El único default habilita analítica y deniega publicidad antes de GA4 y GTM.
 * Incluye ads_data_redaction y url_passthrough. El update lo hace la app
 * (applyCookieConsentChoice) y, si ya había una elección, el script de restore.
 */

import { resolveGa4MeasurementId } from './ga4Snippets';
import { buildDeferredMeasurementHeadBlock } from './deferredMeasurementSnippets';
import { COOKIE_CONSENT_STORAGE_KEY, COOKIE_CONSENT_VERSION } from './consent';

const GTM_PRODUCTION_CONTAINER_ID = 'GTM-N7NS8Z47';

export function resolveGtmContainerId(
  mode: string,
  env: Record<string, string | undefined>,
): string | undefined {
  const raw = env.VITE_GTM_CONTAINER_ID?.trim();
  if (raw === 'false' || raw === 'none' || raw === 'off' || raw === '0') return undefined;
  if (raw) return raw;
  if (mode === 'production') return GTM_PRODUCTION_CONTAINER_ID;
  return undefined;
}

function escapeGtmId(containerId: string): string {
  if (!/^GTM-[A-Z0-9]+$/i.test(containerId)) {
    throw new Error(`[gtm] invalid container id: ${containerId}`);
  }
  return containerId;
}

export function buildGtmConsentDefaultSnippet(): string {
  return `<script id="ds-gtm-consent-default">
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  window.ga4DataLayer = window.ga4DataLayer || [];
  function ga4Gtag(){ga4DataLayer.push(arguments);}
  function dsConsent(command, key, value) {
    gtag(command, key, value);
    ga4Gtag(command, key, typeof value === 'object' ? Object.assign({}, value) : value);
  }
  dsConsent('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
    functionality_storage: 'denied',
    personalization_storage: 'denied',
    security_storage: 'granted',
    wait_for_update: 500
  });
  dsConsent('set', 'ads_data_redaction', true);
  dsConsent('set', 'url_passthrough', true);
</script>`;
}

/** Restaura consentimiento guardado antes de cargar gtm.js (visitantes recurrentes). */
export function buildGtmConsentRestoreSnippet(): string {
  const key = COOKIE_CONSENT_STORAGE_KEY;
  const version = COOKIE_CONSENT_VERSION;
  return `<script id="ds-gtm-consent-restore">
  (function () {
    try {
      var raw = localStorage.getItem(${JSON.stringify(key)});
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || data.v !== ${version} || (data.choice !== 'measurement' && data.choice !== 'essential')) return;
      var accepted = data.choice === 'measurement';
      var state = accepted ? 'granted' : 'denied';
      dsConsent('consent', 'update', {
        ad_storage: state,
        ad_user_data: state,
        ad_personalization: state,
        analytics_storage: state,
        functionality_storage: state,
        personalization_storage: state
      });
      dsConsent('set', 'ads_data_redaction', !accepted);
    } catch (e) { /* noop */ }
  })();
</script>`;
}

export function buildGtmHeadSnippet(
  containerId: string,
  mode: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const id = escapeGtmId(containerId);
  const ga4Id = resolveGa4MeasurementId(mode, env);
  const tagsBlock = ga4Id
    ? `${buildDeferredMeasurementHeadBlock(ga4Id, id)}\n`
    : `<!-- Google Tag Manager -->
<script id="ds-gtm-head">(function(w,d,s,l,i){
  function loadTags(){
    if(w.__dsMeasurementTagsLoaded)return;
    w.__dsMeasurementTagsLoaded=true;
    w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
    var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);
  }
  if(d.readyState==='complete')loadTags();
  else w.addEventListener('load',loadTags,{once:true});
})(window,document,'script','dataLayer','${id}');</script>
<!-- End Google Tag Manager -->`;
  return `${buildGtmConsentDefaultSnippet()}
${buildGtmConsentRestoreSnippet()}
${tagsBlock}`;
}

export function buildGtmBodySnippet(containerId: string): string {
  const id = escapeGtmId(containerId);
  return `<!-- Google Tag Manager (noscript) -->
<noscript id="ds-gtm-noscript"><iframe src="https://www.googletagmanager.com/ns.html?id=${id}"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->`;
}

/** Idempotent HTML injection for dist/index.html (Vite build). */
export function injectGtmIntoHtml(
  html: string,
  containerId: string,
  mode: string,
  env: Record<string, string | undefined> = process.env,
): string {
  if (html.includes('googletagmanager.com/gtm.js')) return html;
  const headSnippet = buildGtmHeadSnippet(containerId, mode, env);
  const bodySnippet = buildGtmBodySnippet(containerId);

  const viewportMeta = /<meta\s+name="viewport"[^>]*\/?>\s*/i;
  if (!viewportMeta.test(html)) {
    throw new Error('[gtm] injectGtmIntoHtml: missing viewport meta (charset must stay first in head)');
  }
  const withHead = html.replace(viewportMeta, (match) => `${match}    ${headSnippet}\n`);
  return withHead.replace(/<body(\s[^>]*)?>/i, (match) => `${match}\n    ${bodySnippet}\n`);
}

export { GTM_PRODUCTION_CONTAINER_ID };
