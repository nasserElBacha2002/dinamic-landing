# Medición, indexación y GEO — Fase 5

## Google Search Console

1. Verificar propiedad de dominio `dinamicsystems.com` (DNS TXT o HTML file).
2. Enviar sitemap: `https://dinamicsystems.com/sitemap.xml` (15 URLs indexables: home, 3 hubs, 4 servicios, 3 industrias, 4 recursos). Verificar HTTP 200 con Googlebot, no solo con el navegador.
3. Inspeccionar URLs prioritarias (home + servicios).
4. Revisar cobertura, CWV, consultas, CTR y posición mensualmente.
5. **No** guardar claves privadas en el repositorio.

## Bing Webmaster Tools

1. Verificar el sitio (o importar desde GSC si aplica).
2. Enviar el mismo sitemap.
3. Evaluar IndexNow solo si la clave puede gestionarse fuera del repo público. No commitear la clave.

## Analítica

| Variable | Uso |
|----------|-----|
| `VITE_ANALYTICS_PROVIDER` | `plausible` \| `none` / omitido |
| `VITE_PLAUSIBLE_DOMAIN` | Dominio Plausible (obligatorio si provider=plausible) |

**GTM de Systems:** el build de producción carga `GTM-N7NS8Z47` con Consent Mode v2 (`analytics_storage: granted` y los tres `ad_*` en `denied` por defecto). La política `VITE_MEASUREMENT_CONSENT_POLICY=advanced` está aprobada por Nasser el 2/12/2026. **GA4** (`G-F8CLYE6SGM`) se carga en el mismo `<head>` (después de consent default/restore, antes de `gtm.js`) con `gtag/js?id=G-F8CLYE6SGM&l=ga4DataLayer` async y `ga4Gtag('config', …, { send_page_view: false })`. La vista automática se desactiva antes de `js` y en `config`. El tracker SPA deduplica las vistas de GA4 y de GTM por separado. `VITE_ANALYTICS_PROVIDER=gtag` (Plausible alternativo) sigue desacoplado.

**Colas separadas.** Tanto el default como la restauración y los cambios de Consent Mode llegan a ambas colas. GTM usa `window.dataLayer` y recibe un único objeto `generate_lead` por confirmación. Su trigger de Ads también reconoce comandos del mismo nombre aunque tengan `send_to`. Por eso los eventos de GA4 se envían por `window.ga4Gtag` a `window.ga4DataLayer`. En `advanced`, solo esta cola emite `page_view` una vez por carga y por cambio de ruta o consulta sanitizada, incluso sin elección o con «Solo necesarias». Se respeta el consentimiento restaurado antes de las etiquetas. Aceptar, rechazar o cambiar solo el hash no repite la vista. En `conservative`, GA4 requiere aceptación. El objeto `spa_page_view` se conserva solo después de aceptar en GTM, que no tiene etiqueta GA4. Las conversiones directas de teléfono y WhatsApp siguen en `window.gtag`.

**DebugView (solo diagnóstico, no dejar en producción):** en consola del navegador, con cookies de medición aceptadas: `ga4Gtag('config', 'G-F8CLYE6SGM', { debug_mode: true });` y abrir **Admin → DebugView** en la propiedad GA4. Quitar con `debug_mode: false` o recargar sin ese override.

Eventos (sin PII ni texto libre del formulario):

- `contact_form_started` (una vez por montaje)
- `contact_form_submitted` / `contact_form_error`
- `contact_email_clicked` / `contact_phone_clicked`
- `service_cta_clicked`

### Privacidad / cookies

- **Plausible**: sin cookies propias típicas; banner no obligatorio por defecto (confirmar con asesoría local).
- **GTM / GA4 / Google Ads:** Consent Mode advanced en el build de producción. Google Analytics usa cookies analíticas por defecto. La publicidad solo se habilita si aceptás. «Solo necesarias» deniega ambas y se restaura antes de cargar las etiquetas. El evento `generate_lead` no lleva datos personales.
- **Páginas legales públicas:** no publicadas hasta texto aprobado. Ver `deploy/CONTENT_EVIDENCE.md` / backlog legal. No usar placeholders `noindex` en producción.

## Monitoreo GEO manual

Plantilla: `deploy/GEO_MONITORING_TEMPLATE.md`.

## Performance

- Lighthouse en home + servicio + recurso
- `twitter:card=summary` mientras el asset OG sea el logo
- Bundle JS > 500 kB (aviso Vite)

## CI

`.github/workflows/ci.yml`:

```bash
npm ci
npm run typecheck
npm run build:validated
npx playwright install --with-deps chromium
npx playwright test --list
npm run test:ssg-smoke
```

`build:validated` ya incluye `validate:links` (no duplicar).
