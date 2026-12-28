# Guía editorial — Blog Dinamic Systems (Opción B)

El blog es **100 % estático**: cada artículo es un archivo Markdown en `src/content/blog/posts/` con frontmatter YAML validado en build. No hay base de datos ni panel en producción.

## Ubicación y campos

Crear `src/content/blog/posts/<slug>.md` (el `slug` del frontmatter debe coincidir con el nombre de archivo recomendado).

| Campo | Reglas |
| --- | --- |
| `slug` | `a-z`, `0-9` y guiones; único en el repo (incluye borradores) |
| `title` | Título visible en la página (se recorta espacios en build) |
| `summary` | Bajada bajo el H1 |
| `metaTitle` | ≤ 120 caracteres; `<title>` y `og:title` |
| `metaDescription` | ≤ 320 caracteres; meta description y `og:description` |
| `heroImage` | Opcional; ruta bajo `public/blog/` servida como `/blog/…`, o URL `https://` |
| `heroImageAlt` | **Obligatorio** si hay `heroImage` |
| `publishedAt` / `updatedAt` | `YYYY-MM-DD`; `updatedAt` ≥ `publishedAt` |
| `status` | `draft` (validación en CI, **no** entra al bundle JS ni al sitemap) o `published` |

**Imágenes:** subí archivos a `public/blog/` (p. ej. `public/blog/mi-articulo-hero.webp`) y referenciá `/blog/mi-articulo-hero.webp` en `heroImage`. Las imágenes del cuerpo usan Markdown `![alt](url)` con `https://` o rutas `/…`.

**Frontmatter:** solo YAML entre líneas `---` (sin `---json`, `---js` ni motores custom). Campos desconocidos fallan el build (schema estricto).

**Fechas:** un post `published` no puede tener `publishedAt` posterior a la fecha UTC del build (no hay programación futura en esta versión).

El cuerpo es Markdown (subconjunto GFM documentado en `src/content/blog/markdown.ts`). En build se convierte a HTML y se **sanitiza** (sin scripts ni HTML arbitrario; `#` en el cuerpo se renderiza como `<h2>`).

## Flujo GitHub (publicar / despublicar)

1. **Rama:** `cursor/<tema>-5ae7` desde `main` (o la convención del equipo).
2. **Borrador:** `status: draft` mientras redactás; el post no se embebe en el bundle, no se prerenderiza ni aparece en `/blog/`.
3. **PR:** abrir contra `main` con el `.md`, assets en `public/blog/` si aplica, y revisión editorial.
4. **Publicar:** `status: published` en el PR aprobado (merge a `main`).
5. **Despublicar sin `--delete` en Hostinger:** `status: draft` o quitar el `.md` en un PR; el deploy aditivo no borra carpetas remotas. Reemplazá o limpiá `public_html/blog/<slug>/` a mano si hace falta, o añadí redirect en `.htaccess` en un PR aparte.

## Qué no incluir

- Texto placeholder, lorem ipsum o artículos de relleno con `published` en `main`.
- Menciones o enlaces a **Dinamic Operations**.
- Zonas geográficas tipo **AMBA** en copy del blog.
- CTAs con la palabra **demo**; usar **evaluación de inventario**.

## Validación local

```bash
npm run typecheck
npm run test:blog
npm run build:validated   # ejecuta generate-blog-bundle.ts antes de Vite
npm run validate:seo-build
npm run validate:links
python3 scripts/editorial_scan.py --dist dist
npm run test:ssg-smoke
npx playwright test tests/blog-ssg.spec.ts
```

## Vacío en producción

Si no hay posts `published`, `/blog/` muestra un empty state con CTA de evaluación de inventario. Es el estado esperado hasta el primer artículo aprobado.