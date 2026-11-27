# SEO y conversión — validación

**Fecha:** 2026-11-12

---

## Comandos ejecutados

```bash
export VITE_API_BASE_URL=https://api-landing.dinamiceducation.com
npm run typecheck
npm run build
npm run validate:seo-build
npm run validate:links
npx playwright install chromium
npm run test:ssg-smoke
```

Resultados:

| Comando | Resultado |
|---------|-----------|
| `typecheck` | OK |
| `vite build` + `prerender` | OK (47 páginas + sitemap) |
| `validate:seo-build` | **all checks passed** |
| `validate:links` | **all checks passed** (47 paths) |
| `test:ssg-smoke` | **16/16 passed** (~30s) |

---

## URLs y HTTP (producción live, pre-deploy `.htaccess`)

| URL solicitada | Código final | URL efectiva | Redirects |
|----------------|--------------|--------------|-----------|
| `http://dinamicsystems.com/` | 200 | `https://dinamicsystems.com/` | 1 |
| `https://dinamicsystems.com/` | 200 | `https://dinamicsystems.com/` | 0 |
| `http://www.dinamicsystems.com/` | 200 | `https://www.dinamicsystems.com/` | 1 |
| `https://www.dinamicsystems.com/` | 200 | `https://www.dinamicsystems.com/` | 0 |
| `https://dinamicsystems.com/index.html` | 200 | `https://dinamicsystems.com/index.html` | 0 |
| `https://www.dinamicsystems.com/index.html` | 200 | `https://www.dinamicsystems.com/index.html` | 0 |
| `https://dinamicsystems.com/sitemap.xml` (curl default) | 200 | — | 0 |
| `https://dinamicsystems.com/sitemap.xml` (UA Googlebot) | **403** | — | 0 |
| `https://dinamicsystems.com/robots.txt` | 200 | — | 0 |
| `GET https://api-landing.dinamiceducation.com/health` | **502** | — | — |
| `POST https://api-landing.dinamiceducation.com/api/contact` | **502** | — | — |

Tras deploy del nuevo `.htaccess` (validado en `dist/.htaccess` local), se espera:

- `https://www.dinamicsystems.com/*` → 301 → `https://dinamicsystems.com/*`
- `https://dinamicsystems.com/index.html` → 301 → `https://dinamicsystems.com/`
- `https://dinamicsystems.com/servicios/foo/index.html` → 301 → `https://dinamicsystems.com/servicios/foo/`

---

## Canonical / robots / sitemap

| Chequeo | Resultado |
|---------|-----------|
| Home canonical | `https://dinamicsystems.com/` |
| `/servicios/inventarios-fisicos/` canonical | `https://dinamicsystems.com/servicios/inventarios-fisicos/` |
| www home canonical (live) | Apunta a apex (correcto en tag; host sin 301) |
| Una canonical por documento (build) | OK (`validate:seo-build` todas las rutas) |
| `robots.txt` | Allow `/`, Sitemap apex |
| Sitemap URLs | 47, todas `https://dinamicsystems.com/…/`, sin 404, sin `/investigacion/` hub |
| Meta robots comercial | `index, follow` |
| 404 | `noindex, follow` |

---

## Contenido Servicios (home)

| Chequeo | Resultado |
|---------|-----------|
| Ocurrencias del párrafo intro en `dist/index.html` | **1** (`rg -c`) |
| Playwright `#servicios` intro count | **1** |
| H2 «Inventarios físicos y modalidades de control» | Presente |
| Tarjetas de servicio | Visibles en smoke tests |

---

## Formulario y CTA

| Chequeo | Entorno | Resultado |
|---------|---------|-----------|
| Form visible `#contacto` | Playwright preview + mock `/api/contact` | OK |
| Header `/#contacto` desde inventarios físicos | Playwright | OK |
| Validación campos vacíos | Código Zod + UI errors | OK (estático) |
| Submit éxito solo con HTTP 200 `{ok:true}` | Código `submitContactConsultation` | OK |
| POST producción | Live API | **502 — fallo** |
| Recepción email | Producción | **PENDING_EXTERNAL_VALIDATION** |
| Analítica | Build sin `VITE_ANALYTICS_PROVIDER` | Sin scripts; eventos no disparan |

CTA comerciales: smoke tests confirman navegación a hubs/servicios y ancla contacto sin errores de consola/hidratación en rutas muestreadas.

---

## Pruebas no ejecutadas

| Prueba | Motivo |
|--------|--------|
| Envío real de correo | Restricción operativa + API 502 |
| Verificación post-deploy de 301 www/index.html | Requiere deploy Hostinger autorizado |
| Googlebot 403 mitigación | Requiere hPanel |

---

## Estado recepción de correo

**PENDING_EXTERNAL_VALIDATION** — API productivo no alcanzable (502). Código de servidor (`server/mailer.ts`, validación, rate limit) revisado estáticamente; sin prueba SMTP.

---

## Estado analítica

**VALIDATED_NO_CHANGE_REQUIRED** — Provider `none` por defecto. Propuesta documentada en `deploy/MEASUREMENT_AND_INDEXING.md` (Plausible + eventos sin PII).
