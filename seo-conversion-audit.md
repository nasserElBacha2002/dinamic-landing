# SEO y conversión — auditoría

**Fecha:** 2026-11-12  
**Sitio:** https://dinamicsystems.com/  
**Rama:** `main` (cambios locales sin push)

---

## Arquitectura detectada

| Capa | Tecnología | Ubicación |
|------|------------|-----------|
| Frontend | React 19 + Vite 6 + Mantine, MPA con prerender SSR | `src/`, `scripts/prerender.ts`, artefacto `dist/` |
| SEO | `SeoHead`, `pageSeo.ts`, `serializePageHead` en prerender, JSON-LD | `src/seo/` |
| Rutas publicadas | `publishedRoutes`, sitemap 47 URLs | `src/routes.ts` |
| Hosting estático | Hostinger LiteSpeed, `.htaccess`, sin SPA fallback | `public/.htaccess` → `dist/.htaccess` |
| Redirects legados | 33 reglas 301 exactas | `public/.htaccess`, `src/seo/phase1InternalRedirects.ts` |
| API contacto | Express + Nodemailer | `server/` en `api-landing.dinamiceducation.com` |
| Formulario | `ContactSection`, react-hook-form + Zod | `src/components/sections/ContactSection.tsx` |
| Analítica | Plausible opcional (`VITE_ANALYTICS_PROVIDER`); default `none` | `src/lib/analytics/events.ts` |
| Tests | `validate:seo-build`, `validate:links`, Playwright `tests/ssg-smoke.spec.ts` | `scripts/`, `tests/` |

---

## Ticket P1 — Consolidación canónica SEO

### Evidencia inicial (producción, pre-deploy)

| Variante | HTTP final | Redirects | Notas |
|----------|------------|-----------|-------|
| `http://dinamicsystems.com/` | 200 → `https://dinamicsystems.com/` | 1×301 HTTP→HTTPS | OK |
| `https://dinamicsystems.com/` | 200 | 0 | Preferida |
| `http://www…` | 200 → `https://www…` | 1×301 HTTP→HTTPS | OK |
| `https://www.dinamicsystems.com/` | **200** | 0 | **Sin 301 a apex** — duplicación indexable |
| `https://dinamicsystems.com/index.html` | **200** | 0 | **Sin 301 a `/`** |
| `https://www…/index.html` | **200** | 0 | Duplicado www + index.html |

- Canonical en home y servicios (apex, HTTPS, trailing slash en rutas interiores): **correcto** en HTML prerenderizado.
- `robots.txt`: `Allow: /`, sitemap apex — **correcto**.
- `sitemap.xml`: 47 URLs, solo `https://dinamicsystems.com/…`, trailing slash — **correcto** en producción live.
- Googlebot sobre `sitemap.xml`: **403** (LiteSpeed/Hostinger bot protection) — riesgo de indexación, documentado previamente.
- Meta robots en páginas comerciales muestreadas: `index, follow`.

### Causa raíz

1. **www vs apex:** No hay regla de host en `.htaccess` desplegado; ambos hosts sirven 200 con el mismo HTML (canonical apunta a apex, pero la URL www sigue siendo fetchable).
2. **`/index.html`:** `DirectoryIndex index.html` sin redirect explícito de la URL visible `index.html`.
3. **403 sitemap para Googlebot:** Configuración de hosting/bots, no del repositorio; mitigación parcial ya en `.htaccess` (`FilesMatch` robots/sitemap).

### Correcciones realizadas (repo)

En `public/.htaccess` (se copia a `dist/` en build):

- 301 `www.dinamicsystems.com` → `https://dinamicsystems.com/…`
- 301 `/index.html` → `/`
- 301 `…/index.html` → `…/` (rutas anidadas)

En `scripts/validate-seo-build.ts`: aserciones de las reglas anteriores.

**Pendiente de deploy:** Las reglas no aplican en producción hasta subir `dist/` a Hostinger.

### Riesgos restantes

| ID | Clasificación | Descripción |
|----|---------------|-------------|
| SEO-WWW | CONFIRMED_DEFECT (mitigado en repo) | Producción live aún sin 301 www hasta deploy |
| SEO-INDEX | CONFIRMED_DEFECT (mitigado en repo) | `/index.html` sigue 200 en live |
| SEO-SITEMAP-403 | PROBABLE_RISK | Googlebot 403 en sitemap — requiere hPanel / Bot Protection |
| SEO-CANONICAL | VALIDATED | Tags absolutos HTTPS apex coherentes con sitemap |

---

## Ticket P2 — Contenido duplicado en Servicios (home)

### Evidencia inicial

En `ServicesMapSection.tsx` el párrafo introductorio existía **dos veces** en el DOM: una copia visible solo en mobile (`display: block` / `md: none`) y otra solo en desktop (`visibleFrom="md"`). No se mostraban simultáneamente en pantalla, pero el HTML/prerender contenía el texto duplicado (contador = 2 en HTML previo).

### Causa raíz

Patrón responsive con dos nodos de texto idénticos en lugar de un único párrafo compartido.

### Corrección

Un solo `<Text>` con el párrafo introductorio; jerarquía H2, tarjetas y CTA sin cambios.

Test de regresión en Playwright: cuenta = 1 en `#servicios`.

### Estado

**IMPLEMENTED_VALIDATED** (build local + Playwright).

---

## Ticket P1 — Formulario y conversión

### Evidencia inicial

- Formulario en home (`#contacto`) e interior vía `/#contacto` — CTAs coherentes en `routes`/templates.
- Bundle de producción embede `VITE_API_BASE_URL` → `https://api-landing.dinamiceducation.com`.
- **Producción:** `GET /health` y `POST /api/contact` en ese host responden **502 Bad Gateway** (nginx).
- Analítica: provider default `none`; eventos definidos sin PII; éxito/error solo tras respuesta HTTP del submit.

### Causa raíz conversión

**Backend API caído o mal proxyado** en el servidor de `api-landing.dinamiceducation.com` — fuera del repositorio del frontend. El frontend muestra error al usuario si el POST falla (no hay falso éxito salvo honeypot silencioso, comportamiento antispam esperado).

### Frontend (código)

| Aspecto | Estado |
|---------|--------|
| Validación Zod (campos requeridos, email, mensaje mínimo) | VALIDATED (código) |
| `loading` en submit / prevención UI | VALIDATED |
| Errores visibles (notificación + `aria-live`) | VALIDATED |
| Honeypot `botTrap` | VALIDATED |
| Rate limit servidor (8/15 min por IP) | VALIDATED (código) |
| CORS apex + www | VALIDATED (código) |
| E2E con mock API | VALIDATED (Playwright) |
| E2E producción / recepción email | **NOT_VERIFIABLE** — API 502 |

### Correcciones en esta intervención

Ninguna en lógica del formulario (defecto confirmado es infraestructura API). Documentado para operaciones.

### Riesgos restantes

| ID | Clasificación |
|----|---------------|
| CONV-API-502 | CONFIRMED_DEFECT — conversión rota en producción hasta restaurar API |
| CONV-EMAIL | NOT_VERIFIABLE sin API operativa |
| CONV-ANALYTICS | VALIDATED_NO_CHANGE_REQUIRED — sin Plausible en build por defecto |

---

## Archivo auxiliar deploy

Se añadió `public/a/.htaccess` (`Options +Indexes`) faltante respecto al validador y la documentación Hostinger del directorio legado `/a`.

---

## Resumen adversarial

- No se detectaron canonicals contradictorios ni `noindex` accidental en páginas comerciales del build.
- No se alteraron destinatarios SMTP ni secretos.
- Los 301 internos de slugs legados siguen en `.htaccess` sin cadenas.
- **Riesgo producción inmediato:** formulario no entrega leads mientras el API devuelva 502.
