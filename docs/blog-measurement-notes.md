# Blog + medición GA4 (notas)

## Doble `page_view` en carga inicial (DIN-616 / v3)

Con consentimiento de medición **preaceptado** (`localStorage`) y todo el tráfico de `analytics.google.com` interceptado en Playwright, una sola navegación a `/` o `/blog/` puede registrar **dos** hits `en=page_view` con el mismo `tid` (G-F8CLYE6SGM).

**Evidencia (headless, build de producción):**

1. `gtag('config', …, { send_page_view: false })` en el snippet GA4 (`src/lib/analytics/ga4Snippets.ts`) desactiva el page view automático del config.
2. `SpaPageViewTracker` emite **un** `page_view` vía `pushGa4PageView` por ruta (deduplicado por path en `spaPageView.ts`).
3. El contenedor **GTM** (GTM-N7NS8Z47) sigue cargándose en el `<head>` y puede disparar un tag GA4 adicional en la primera carga; esto es **anterior a DIN-641** y no se alteró el wiring GTM↔GA4 en el PR del blog.

**Conclusión:** no es regresión del pipeline del blog; ampliar deduplicación cruzada GTM/GA4 queda fuera de alcance DIN-641. Los tests DIN-616 verifican ≥1 hit real a `analytics.google.com` y el dataLayer `page_view` sin duplicados por navegación SPA.