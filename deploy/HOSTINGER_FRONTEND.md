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

## Blog estático (`blog/`)

- **Build:** `npm run build:validated` genera `dist/blog/index.html` y, por cada post con `status: published`, `dist/blog/<slug>/index.html`.
- **Deploy:** `blog/` está en `deploy/hostinger-rsync-paths.txt`. El rsync es **aditivo** (sin `--delete`): no toca `a/`, `.vite/` ni `.htaccess` de la raíz.
- **Dry-run:** antes de un live deploy, corré el workflow o el script en modo simulación (`DRY_RUN=true`) y confirmá que la lista itemizada incluye `blog/` y no muestra `*deleting`:

  ```bash
  DRY_RUN=true bash scripts/deploy/hostinger-rsync.sh
  ```

  (Requiere variables SSH de CI o entorno local equivalente; sin credenciales, validá que `deploy/hostinger-rsync-paths.txt` contiene `blog/` y que `npm run build:validated` crea `dist/blog/index.html`.)

- **Despublicar un artículo:** en una rama desde `main` (p. ej. `cursor/<tema>-5ae7`), pasar el frontmatter a `draft` o eliminar el `.md`, mergear y volver a desplegar. El rsync **no usa `--delete`**: `public_html/blog/<slug>/` puede quedar en el servidor hasta limpieza manual en hPanel o un redirect en `.htaccess` en un PR aparte. El sitemap y el bundle dejan de incluir el slug en el próximo `build:validated`.
- **Editorial:** ver `docs/blog-editorial-guide.md`.

## Rollback

Conservá el `dist/` anterior (zip) antes de subir.

## Alcance actual

Publicadas indexables: home + 3 hubs (`/servicios/`, `/industrias/`, `/recursos/`) + 4 servicios + 3 industrias + 4 recursos (15 URLs en sitemap).  
Páginas legales públicas: **no publicadas** hasta texto aprobado. El aviso de medición está en el banner y en «Configuración de cookies» (actualizado el 2 de diciembre de 2026).  
Casos de éxito indexables: pendientes de evidencia (`deploy/CONTENT_EVIDENCE.md`).  
Medición: `deploy/MEASUREMENT_AND_INDEXING.md`.

### Build / API

Antes de `npm run build` en Hostinger, definir `VITE_API_BASE_URL` (recomendado) o `VITE_DEPLOY_ENV=production` para el fallback explícito. No alcanza con un `vite build` genérico sin variables.

## Deploy automático con GitHub Actions (DIN-614)

Workflow: `.github/workflows/deploy-hostinger.yml`. Script: `scripts/deploy/hostinger-rsync.sh`. Lista de rutas: `deploy/hostinger-rsync-paths.txt`.

**Reglas (Nasser, 09/12/2026):**

- **No se borra nada en el servidor** (en `public_html`). No se usa `--delete` ni hay pasos de limpieza del docroot. Los bundles viejos de `assets/` quedan.
- **Solo se suben las rutas de la lista explícita**, que se pasa con `rsync --files-from`. Además hay `--exclude` fijos para `/a/`, `/.vite/` y `/.htaccess`.
  - La lista sale de un `npm run build:validated` sobre main `3313b44`.
  - Archivos: `index.html`, `404.html`, `favicon.svg`, `logo.png`, `robots.txt` y `sitemap.xml`.
  - Carpetas: `assets/`, `fonts/` y 8 carpetas de sección: `servicios/`, `industrias/`, `recursos/`, `buenas-practicas/`, `innovacion/`, `investigacion/`, `preguntas-frecuentes/` y `blog/` (DIN-641). Cada artículo publicado genera `blog/<slug>/index.html` dentro de `blog/`.
- **`.htaccess` de la raíz queda afuera** hasta compararlo con el del servidor. Si hay que actualizarlo, se hace a mano o se agrega a la lista en un PR aparte.
- **Backup previo solo de lo que se sobrescribe** (solo en deploy live).
  - Antes del primer backup, el script crea `HOSTINGER_BACKUP_DIR` en el servidor con `mkdir -p` (la carpeta puede no existir aún).
  - Corre un dry-run con checksum (`-rlcni`) y toma los archivos `>f` que no son nuevos.
  - Esos archivos se empaquetan en `HOSTINGER_BACKUP_DIR/<AAAAMMDD-HHMMSS>-<sha>/overwritten-files.tar.gz`, fuera de `public_html`.
  - Se guardan los últimos 5 backups. La poda solo borra carpetas con ese patrón **dentro de** `HOSTINGER_BACKUP_DIR` (no toca `public_html`).
- **Por defecto todo es dry-run**, que solo imprime la lista itemizada:
  - En `push` a main es dry-run salvo que la variable de repositorio `DEPLOY_LIVE` sea `true`.
  - En `workflow_dispatch` es dry-run salvo que el input `dry_run` sea `false`.
- **Autenticación:** clave SSH, nunca contraseña. Se usa `StrictHostKeyChecking=yes` con `HOSTINGER_SSH_KNOWN_HOSTS`.

### Jobs

1. **`validate`**: hace checkout del `ref` pedido (o del commit del push), corre `typecheck`, `build:validated` y `test:ssg-smoke`, y sube como artefacto el `dist/` validado junto con la lista y el script.
2. **`deploy`**: depende de `validate`, usa el environment `production` y baja ese mismo artefacto. Define el modo y corre el script. Si es live, al final hace un smoke con curl a `/` y `/servicios/`, que deben dar 200.

Hay un grupo de concurrencia `deploy-landing-systems` con `cancel-in-progress: false`.

### Secrets y variables (por nombre)

| Nombre | Tipo | Contenido |
|---|---|---|
| `HOSTINGER_SSH_HOST` | secret | IP o host SSH del plan |
| `HOSTINGER_SSH_PORT` | secret | Puerto SSH (en shared hosting suele ser 65002) |
| `HOSTINGER_SSH_USER` | secret | Usuario SSH |
| `HOSTINGER_SSH_KEY` | secret | Clave **privada** ed25519 dedicada al deploy |
| `HOSTINGER_SSH_KNOWN_HOSTS` | secret | Línea del host key del servidor, verificada contra la huella de hPanel |
| `HOSTINGER_TARGET_DIR` | secret | Docroot: `.../domains/dinamicsystems.com/public_html` |
| `HOSTINGER_BACKUP_DIR` | secret | Carpeta de backups fuera de `public_html` (por ejemplo `.../domains/dinamicsystems.com/deploy-backups`) |
| `DEPLOY_LIVE` | variable de repo | `true` habilita el deploy real en push a main. Si no existe o tiene otro valor, es dry-run. |

### Puesta en marcha (cada paso necesita el OK de Nasser)

1. Generar una clave ed25519 dedicada y cargar **solo la pública** en hPanel → SSH Access → SSH keys.
2. Obtener el host key con `ssh-keyscan -p <puerto> <host>` y comparar su huella (`ssh-keygen -lf`) con la que muestra hPanel. Si coincide, cargar esa línea en `HOSTINGER_SSH_KNOWN_HOSTS`.
3. Cargar los secrets de la tabla.
4. Correr el workflow a mano (workflow_dispatch, `dry_run=true`) y revisar la lista itemizada:
   - No debe aparecer ninguna línea con `a/`, `.htaccess` ni `.vite/`.
   - No debe aparecer `*deleting`.
   - Revisar qué archivos figuran como sobrescriptura (`>f` sin `+++++++++`).
5. Primer live: workflow_dispatch con `dry_run=false`, o crear la variable `DEPLOY_LIVE=true`.

### Rollback

- **Desde el backup:** bajar `overwritten-files.tar.gz` del backup correspondiente y extraerlo dentro de `public_html`. `tar -xzf` solo sobrescribe los archivos que contiene y no borra nada.
  ```bash
  cd <TARGET_DIR> && tar -xzf <BACKUP_DIR>/<fecha>-<sha>/overwritten-files.tar.gz
  ```
  Los archivos que el deploy agregó como nuevos no estaban en el backup y quedan en el servidor (no se borra nada).
- **Desde Git:** Actions → Deploy Hostinger → Run workflow, con `ref` = commit anterior y `dry_run=false`. Reconstruye y valida ese commit y lo sube sin borrar nada.
