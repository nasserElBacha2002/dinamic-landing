# Frontend estático — Hostinger (Fase 3)

La web pública se publica como **archivos estáticos** generados por Vite + prerender SSR (`renderToString`). Cada URL publicada es una carpeta con `index.html`. **No** uses un rewrite SPA hacia `index.html` como sustituto del prerender.

## Requisitos de Node

- Mínimo: **Node.js `>=20.18.1`** (`package.json` → `engines`)
- Ver `.nvmrc`

```bash
node --version
nvm use
```

## Build

```bash
npm install
npm run build:validated
npm run test:ssg-smoke
```

## Qué subir a `public_html`

Subí el contenido de `dist/` **excepto** `dist/a/` y `dist/.vite/`. El reemplazo de bundles viejos, sin tocar `public_html/a/`, está en [Reemplazo en public_html sin tocar a/](#reemplazo-en-public_html-sin-tocar-a).

**No borres** la carpeta `public_html/a/` del servidor. Es un directorio anterior al sitio React (sin `index.html`). El `dist/a/.htaccess` solo habilita el listado; si falta, hay que **fusionarlo** dentro de la carpeta existente, no reemplazar `a/` entera.

```text
index.html
404.html
robots.txt
sitemap.xml
.htaccess
favicon.svg
logo.png
assets/
servicios/index.html
servicios/
  inventarios-fisicos/index.html
  inventarios-con-drones/index.html
  inventarios-ciclicos/index.html
  auditoria-de-inventarios/index.html
industrias/index.html
industrias/
  depositos-centros-distribucion/index.html
  retail-cadenas-sucursales/index.html
  operadores-logisticos-industria/index.html
recursos/index.html
recursos/
  como-realizar-un-inventario-fisico/index.html
  como-preparar-un-deposito-para-un-inventario/index.html
  inventario-general-vs-inventario-ciclico/index.html
  como-funciona-un-inventario-con-drones/index.html
```

No hace falta subir `dist/.vite/`.

## Deep links y trailing slash

```text
https://dinamicsystems.com/servicios/inventarios-ciclicos/
→ public_html/servicios/inventarios-ciclicos/index.html
```

Preferí URLs con barra final. Probá recarga directa (F5) en cada ruta.

## Página 404

Configurá el documento de error 404 como `/404.html`. **No** redirigís rutas desconocidas a `/index.html`.

## Sitemap y crawlers

`sitemap.xml` y `robots.txt` deben responder **HTTP 200** a Googlebot (desktop y smartphone) y Bingbot.

LiteSpeed/Hostinger ha llegado a devolver **403** a algunos user-agents de crawler sobre `sitemap.xml` aunque el archivo exista. El `.htaccess` del `dist/` intenta permitir esos archivos. Si el 403 continúa después del deploy:

1. hPanel → Security / Bot Protection: no bloquear Googlebot ni Bingbot.
2. Desactivar hotlink protection sobre `.xml`.
3. Verificar `https://dinamicsystems.com/sitemap.xml` con el user-agent `Googlebot`.

No reescribir `sitemap.xml` con PHP ni con un generador dinámico.

## Verificación post-deploy

1. Home + 3 hubs + 4 servicios + 3 industrias + 4 recursos (15 URLs del sitemap)
2. URL inventada → `404.html` con noindex
3. `sitemap.xml` — exactamente 15 URLs, HTTP 200, XML válido, trailing slash
4. `/buenas-practicas/`, `/innovacion/` y `/investigacion/` **no** deben existir todavía
5. Formulario → `VITE_API_BASE_URL`

## Variables de entorno del build

En la máquina donde se corre `npm run build` (no en el `.env` del API), antes del build:

```env
VITE_API_BASE_URL=https://api-landing.dinamiceducation.com
VITE_MEASUREMENT_CONSENT_POLICY=advanced
```

`advanced` es la política de medición del build de producción. Nasser la aprobó el 2/12/2026. Si se omite, `vite build` igual usa `advanced`. `conservative` solo si se define a propósito.

No hace falta `VITE_GTM_CONTAINER_ID`: el build de producción embebe `GTM-N7NS8Z47`. No definas otro contenedor.

## Reemplazo en `public_html` sin tocar `a/`

No borres ni reemplaces `public_html/a/` (directorio legado, sin `index.html` del sitio). No subas `dist/a/` encima de esa carpeta.

Para sacar los bundles con hash viejos, borrá solo `public_html/assets/`:

```bash
# Desde public_html en el servidor. No entra en a/.
rm -rf assets
```

En el administrador de archivos: abrí `public_html/assets/` y eliminala. No abras `public_html/a/`.

Después subí el contenido de `dist/` excepto `dist/a/` y excepto `dist/.vite/`: `index.html`, `404.html`, `robots.txt`, `sitemap.xml`, `.htaccess`, `favicon.svg`, `logo.png`, `fonts/` si está, la carpeta `assets/` nueva y las carpetas de páginas (`servicios/`, `industrias/`, `recursos/` y el resto prerenderizado).

El listado de `/a/` sigue dependiendo del `.htaccess` que ya está dentro de `public_html/a/`. No lo reemplaces vaciando esa carpeta.

## Rollback

Conservá el `dist/` anterior (zip) antes de subir.

## Alcance actual

Publicadas indexables: home + 3 hubs (`/servicios/`, `/industrias/`, `/recursos/`) + 4 servicios + 3 industrias + 4 recursos (15 URLs en sitemap).  
Páginas legales públicas: **no publicadas** hasta texto aprobado. El aviso de medición está en el banner y en «Configuración de cookies» (actualizado el 2 de diciembre de 2026).  
Casos de éxito indexables: pendientes de evidencia (`deploy/CONTENT_EVIDENCE.md`).  
Medición: `deploy/MEASUREMENT_AND_INDEXING.md`.

### Build / API

Antes de `npm run build` en Hostinger, definir `VITE_API_BASE_URL` (recomendado) o `VITE_DEPLOY_ENV=production` para el fallback explícito. No alcanza con un `vite build` genérico sin variables.
