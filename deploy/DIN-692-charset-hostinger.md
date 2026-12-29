# DIN-692 — Plan: `Content-Type` con charset en producción

## Hallazgo (solo lectura en repo)

- `public/.htaccess` define `AddDefaultCharset UTF-8` dentro de `<IfModule mod_mime.c>`.
- `deploy/hostinger-rsync-paths.txt` línea 5 excluye explícitamente `.htaccess` del rsync a `public_html`.
- Por eso el deploy aditivo actual **no sube** esa directiva; `https://dinamicsystems.com/` puede responder `Content-Type: text/html` sin `charset`.

## Objetivo

Servir HTML con charset UTF-8 explícito sin perder reglas existentes en el `.htaccess` del servidor.

## Pasos (requieren aprobación; no automatizar desde CI)

1. **Respaldo**
   - En hPanel → Archivos → `public_html/.htaccess`, descargar copia con fecha (`htaccess-backup-YYYYMMDD.txt`).
   - Opcional: snapshot DNS/hosting según política de Hostinger.

2. **Comparación**
   - Diff línea a línea entre:
     - `.htaccess` remoto actual
     - `public/.htaccess` del repo
   - Conservar **todas** las reglas que solo existan en el servidor (redirects, LiteSpeed, seguridad, etc.).
   - Integrar solo el bloque necesario si falta en remoto, por ejemplo:

     ```apache
     <IfModule mod_mime.c>
         AddDefaultCharset UTF-8
     </IfModule>
     ```

3. **Validación previa**
   - `curl -sI https://dinamicsystems.com/ | grep -i content-type` (anotar valor actual).
   - Tras el cambio: debe incluir `charset=UTF-8` (p. ej. `text/html; charset=UTF-8`).

4. **Aplicación**
   - Editar en hPanel o subir **manualmente** el `.htaccess` fusionado (no habilitar rsync de `.htaccess` sin revisión completa).
   - No usar `--delete` en deploy.

5. **Rollback**

   Restaurar el archivo del paso 1 si el sitio deja de responder o las reglas de rewrite fallan.

## Alternativa documentada (fuera de alcance DIN-692)

Añadir `.htaccess` a `deploy/hostinger-rsync-paths.txt` solo después de fusionar con el remoto y aprobar el diff en un ticket aparte.
