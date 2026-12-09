#!/usr/bin/env bash
# DIN-614 — Deploy de dist/ a Hostinger por SSH + rsync, SIN borrar nada.
#
# Reglas (Nasser, 09/12/2026):
#   - Nunca se usa --delete ni ningún paso de limpieza en public_html.
#   - Solo se suben las rutas de deploy/hostinger-rsync-paths.txt (lista explícita).
#   - a/, .vite/ y .htaccess nunca se suben.
#   - Antes de subir (solo en modo live) se respaldan SOLO los archivos que se van a
#     sobrescribir, en HOSTINGER_BACKUP_DIR (fuera de public_html). Se guardan los últimos 5.
#   - Modo por defecto: dry-run (solo muestra la lista itemizada).
#
# Variables:
#   DRY_RUN                 "true" (default) | "false"
#   DIST_DIR                carpeta dist local (default: dist)
#   PATHS_FILE              lista de rutas (default: deploy/hostinger-rsync-paths.txt)
#   DEPLOY_SHA              sha corto para nombrar el backup (default: local)
#   DEPLOY_TRANSPORT        "ssh" (default) | "local" (solo pruebas locales)
#   HOSTINGER_SSH_HOST/PORT/USER/KEY/KNOWN_HOSTS/TARGET_DIR/BACKUP_DIR   (transport ssh)
#   LOCAL_TARGET_DIR / LOCAL_BACKUP_DIR                                  (transport local)
set -euo pipefail

DRY_RUN="${DRY_RUN:-true}"
DIST_DIR="${DIST_DIR:-dist}"
PATHS_FILE="${PATHS_FILE:-deploy/hostinger-rsync-paths.txt}"
DEPLOY_SHA="${DEPLOY_SHA:-local}"
DEPLOY_TRANSPORT="${DEPLOY_TRANSPORT:-ssh}"
KEEP_BACKUPS=5

die() { echo "::error::$*" >&2; exit 1; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=hostinger-rsync-itemize.sh
source "$SCRIPT_DIR/hostinger-rsync-itemize.sh"

[ -d "$DIST_DIR" ] || die "No existe DIST_DIR=$DIST_DIR"
[ -f "$PATHS_FILE" ] || die "No existe PATHS_FILE=$PATHS_FILE"

# --- 1. Leer y validar la lista explícita -------------------------------------
mapfile -t PATHS < <(sed -e 's/\r$//' -e 's/[[:space:]]*$//' "$PATHS_FILE" | grep -v -e '^#' -e '^$')
[ "${#PATHS[@]}" -gt 0 ] || die "La lista de rutas está vacía"

for p in "${PATHS[@]}"; do
  case "$p" in
    /*|*..*|*'//'*) die "Ruta no permitida en la lista: '$p'" ;;
    a|a/*|.vite|.vite/*|.htaccess) die "Ruta excluida a propósito en la lista: '$p'" ;;
  esac
  [ -e "$DIST_DIR/$p" ] || die "La ruta '$p' de la lista no existe en $DIST_DIR"
done

FILES_FROM="$(mktemp)"
printf '%s\n' "${PATHS[@]}" > "$FILES_FROM"

# Archivos que existen en dist pero no están cubiertos por la lista (informativo).
echo "== Rutas de primer nivel en $DIST_DIR que NO se suben =="
while IFS= read -r top; do
  covered=false
  for p in "${PATHS[@]}"; do
    [ "${p%/}" = "$top" ] && covered=true
  done
  $covered || echo "  - $top"
done < <(cd "$DIST_DIR" && ls -A)

# --- 2. Transporte ------------------------------------------------------------
SSH_BASE=()
if [ "$DEPLOY_TRANSPORT" = "ssh" ]; then
  for v in HOSTINGER_SSH_HOST HOSTINGER_SSH_PORT HOSTINGER_SSH_USER HOSTINGER_SSH_KEY \
           HOSTINGER_SSH_KNOWN_HOSTS HOSTINGER_TARGET_DIR HOSTINGER_BACKUP_DIR; do
    [ -n "${!v:-}" ] || die "Falta la variable $v"
  done
  SSH_DIR="$(mktemp -d)"
  chmod 700 "$SSH_DIR"
  printf '%s\n' "$HOSTINGER_SSH_KEY" > "$SSH_DIR/id_deploy"
  chmod 600 "$SSH_DIR/id_deploy"
  printf '%s\n' "$HOSTINGER_SSH_KNOWN_HOSTS" > "$SSH_DIR/known_hosts"
  SSH_BASE=(ssh -p "$HOSTINGER_SSH_PORT" -i "$SSH_DIR/id_deploy" -o IdentitiesOnly=yes
            -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$SSH_DIR/known_hosts"
            -o BatchMode=yes -o PasswordAuthentication=no)
  REMOTE="${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}"
  TARGET="${HOSTINGER_TARGET_DIR%/}"
  BACKUP_ROOT="${HOSTINGER_BACKUP_DIR%/}"
  DEST="$REMOTE:$TARGET/"
  remote() { "${SSH_BASE[@]}" "$REMOTE" "$@"; }
  RSYNC_RSH="$(printf '%q ' "${SSH_BASE[@]}")"
else
  [ -n "${LOCAL_TARGET_DIR:-}" ] || die "Falta LOCAL_TARGET_DIR"
  TARGET="${LOCAL_TARGET_DIR%/}"
  BACKUP_ROOT="${LOCAL_BACKUP_DIR:-}"
  DEST="$TARGET/"
  remote() { bash -c "$*"; }
  RSYNC_RSH=""
fi
[ -n "$BACKUP_ROOT" ] || die "Falta el directorio de backups"

# El directorio de backups no puede estar dentro de public_html.
case "$BACKUP_ROOT/" in
  "$TARGET/"*) die "El directorio de backups ($BACKUP_ROOT) está dentro de $TARGET" ;;
esac
remote "test -d '$TARGET'" || die "No existe el destino $TARGET"

RSYNC_OPTS=(-rlc --itemize-changes --omit-dir-times --chmod=D755,F644
            --files-from="$FILES_FROM"
            # Doble seguro: aunque alguien los agregue a la lista, nunca se suben.
            --exclude='/a/' --exclude='/a/***' --exclude='/.vite/' --exclude='/.vite/***'
            --exclude='/.htaccess')

run_rsync() {
  if [ -n "$RSYNC_RSH" ]; then
    rsync -e "$RSYNC_RSH" "$@"
  else
    rsync "$@"
  fi
}

# --- 3. Dry-run: lista itemizada de lo que se subiría --------------------------
echo
echo "== Dry-run: cambios que haría el deploy en $TARGET (nada se escribe) =="
ITEMIZED="$(mktemp)"
run_rsync -n "${RSYNC_OPTS[@]}" "$DIST_DIR/" "$DEST" | tee "$ITEMIZED"

if hostinger_rsync_itemized_has_deletes "$ITEMIZED"; then
  die "El dry-run muestra borrados. Abortado: el deploy no debe borrar nada."
fi

# Archivos que se van a SOBRESCRIBIR = archivos transferidos que ya existen en destino
# (los nuevos tienen '+++++++++' en las columnas de atributos; ver <f vs >f según transporte).
OVERWRITE_LIST="$(mktemp)"
hostinger_rsync_overwrite_paths "$ITEMIZED" > "$OVERWRITE_LIST"
NEW_COUNT="$(hostinger_rsync_count_new_files "$ITEMIZED")"
OVER_COUNT="$(wc -l < "$OVERWRITE_LIST" | tr -d ' ')"
echo
echo "Archivos nuevos: $NEW_COUNT | Archivos a sobrescribir: $OVER_COUNT"

if [ "$DRY_RUN" != "false" ]; then
  echo
  echo "== MODO DRY-RUN: no se hizo backup ni se subió nada =="
  exit 0
fi

# --- 4. Backup de SOLO los archivos que se van a sobrescribir ------------------
STAMP="$(TZ=America/Argentina/Buenos_Aires date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$BACKUP_ROOT/$STAMP-${DEPLOY_SHA}"
echo
echo "== Asegurar directorio de backups (HOSTINGER_BACKUP_DIR) =="
remote "mkdir -p '$BACKUP_ROOT'"
if [ "$OVER_COUNT" -gt 0 ]; then
  echo
  echo "== Backup previo: $BACKUP_DIR/overwritten-files.tar.gz =="
  remote "mkdir -p '$BACKUP_DIR'"
  remote "cd '$TARGET' && tar -czf '$BACKUP_DIR/overwritten-files.tar.gz' --verbatim-files-from -T -" < "$OVERWRITE_LIST"
  remote "tar -tzf '$BACKUP_DIR/overwritten-files.tar.gz'"
else
  echo "No hay archivos a sobrescribir: no se crea backup."
fi

# Guardar solo los últimos $KEEP_BACKUPS backups (únicamente dentro de BACKUP_ROOT,
# nunca en public_html; solo carpetas con el patrón AAAAMMDD-HHMMSS-sha).
remote "cd '$BACKUP_ROOT' && ls -1d [0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]-* 2>/dev/null | sort -r | tail -n +$((KEEP_BACKUPS + 1)) | while read -r d; do echo \"Backup viejo eliminado: \$d\"; rm -rf -- \"\$d\"; done" || true

# --- 5. Subida real (sin --delete) -------------------------------------------
echo
echo "== Subida real (sin --delete) =="
run_rsync "${RSYNC_OPTS[@]}" "$DIST_DIR/" "$DEST"

# --- 6. Verificación: nada borrado -------------------------------------------
echo
echo "== Verificación posterior: dry-run de control (debería no mostrar transferencias) =="
run_rsync -n "${RSYNC_OPTS[@]}" "$DIST_DIR/" "$DEST"
echo "Deploy terminado."