# Guía editorial — Blog Dinamic Systems (Opción B)

El blog es **100 % estático**: cada artículo es un archivo Markdown en `src/content/blog/posts/` con frontmatter YAML validado en build. No hay base de datos ni panel en producción.

## Ubicación y campos

Crear `src/content/blog/posts/<slug>.md` (el `slug` del frontmatter debe coincidir con el nombre de archivo recomendado).

| Campo | Reglas |
| --- | --- |
| `slug` | `a-z`, `0-9` y guiones; único en el repo |
| `title` | Título visible en la página |
| `summary` | Bajada bajo el H1 |
| `metaTitle` | ≤ 120 caracteres; `<title>` y `og:title` |
| `metaDescription` | ≤ 320 caracteres; meta description y `og:description` |
| `heroImage` | Opcional; ruta pública (`/logo.png`, `/assets/...`) o URL https |
| `heroImageAlt` | **Obligatorio** si hay `heroImage` |
| `publishedAt` / `updatedAt` | `YYYY-MM-DD`; `updatedAt` ≥ `publishedAt` |
| `status` | `draft` (solo validación local/CI) o `published` (entra al sitio y al sitemap) |

El cuerpo es Markdown (GFM). En build se convierte a HTML y se **sanitiza** (sin scripts ni HTML arbitrario).

## Flujo GitHub (publicar / despublicar)

1. **Rama:** `cursor/<tema>-5ae7` o convención del equipo desde `main`.
2. **Borrador:** `status: draft` mientras redactás; el post no se prerenderiza ni aparece en `/blog/`.
3. **PR:** abrir contra `main` con el `.md`, imagen en `public/` si aplica, y revisión editorial.
4. **Publicar:** en el merge, cambiar a `status: published` (o ya venir publicado en el PR aprobado).
5. **Despublicar sin `--delete` en Hostinger:** volver a `status: draft` o eliminar el archivo en un PR; el deploy **no borra** carpetas remotas, así que conviene reemplazar el `index.html` del slug con un deploy que ya no lo genere y, si hace falta, añadir redirect manual en `.htaccess` en un PR aparte.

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
python3 scripts/editorial_scan.py --dist dist
npm run test:ssg-smoke
```

## Vacío en producción

Si no hay posts `published`, `/blog/` muestra un empty state con CTA de evaluación de inventario. Es el estado esperado hasta el primer artículo aprobado.