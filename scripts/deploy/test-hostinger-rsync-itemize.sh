#!/usr/bin/env bash
# Tests del parseo de salida itemizada de rsync para deploy Hostinger (DIN-614).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=hostinger-rsync-itemize.sh
source "$SCRIPT_DIR/hostinger-rsync-itemize.sh"

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

assert_eq() {
  local got=$1 expected=$2 msg=$3
  [ "$got" = "$expected" ] || fail "$msg (esperado=$expected obtenido=$got)"
}

ITEMIZED="$(mktemp)"
trap 'rm -f "$ITEMIZED"' EXIT

# Fragmento basado en salida real de rsync (push SSH + dry-run local); líneas decorativas ignoradas.
cat > "$ITEMIZED" <<'EOF'
.d..t...... ./
<fcsT...... assets/index-a1b2c3.js
<fcsT...... assets/index-d4e5f6.css
<f.st...... favicon.ico
<f+++++++++ nueva-ruta/exclusiva.html
<f+++++++++ otra/nueva.png
<fcsT...... index.html
cd+++++++++ nueva-carpeta/
.d..t...... nueva-carpeta/
>fcsT...... sim-local/push-local.js
>f+++++++++ sim-local/archivo-nuevo-local.txt
*deleting   public_html/viejo-no-usado-en-este-test.txt
EOF

OVER_LIST="$(mktemp)"
trap 'rm -f "$ITEMIZED" "$OVER_LIST"' EXIT
hostinger_rsync_overwrite_paths "$ITEMIZED" > "$OVER_LIST"

NEW_COUNT="$(hostinger_rsync_count_new_files "$ITEMIZED")"
OVER_COUNT="$(hostinger_rsync_count_overwrites "$ITEMIZED")"

# 3 SSH (<fcsT) + 1 SSH (<f.st) + 1 local (>fcsT) = 5 sobrescritos; 2 SSH + 1 local nuevos = 3
assert_eq "$OVER_COUNT" "5" "conteo de sobrescrituras"
assert_eq "$NEW_COUNT" "3" "conteo de archivos nuevos"

mapfile -t OVER_LINES < "$OVER_LIST"
[ "${#OVER_LINES[@]}" -eq 5 ] || fail "lista de sobrescritos: longitud ${#OVER_LINES[@]} != 5"

for path in \
  assets/index-a1b2c3.js \
  assets/index-d4e5f6.css \
  favicon.ico \
  index.html \
  sim-local/push-local.js; do
  printf '%s\n' "${OVER_LINES[@]}" | grep -Fxq "$path" || fail "falta en lista de backup: $path"
done

printf '%s\n' "${OVER_LINES[@]}" | grep -Fxq 'nueva-ruta/exclusiva.html' &&
  fail "archivo nuevo no debe estar en lista de backup"
printf '%s\n' "${OVER_LINES[@]}" | grep -Fxq 'otra/nueva.png' &&
  fail "archivo nuevo no debe estar en lista de backup"
printf '%s\n' "${OVER_LINES[@]}" | grep -Fxq 'sim-local/archivo-nuevo-local.txt' &&
  fail "archivo nuevo local no debe estar en lista de backup"

hostinger_rsync_itemized_has_deletes "$ITEMIZED" || fail "debe detectar líneas *deleting"

NO_DEL="$(mktemp)"
trap 'rm -f "$ITEMIZED" "$OVER_LIST" "$NO_DEL"' EXIT
grep -v '^\*deleting' "$ITEMIZED" > "$NO_DEL"
hostinger_rsync_itemized_has_deletes "$NO_DEL" && fail "no debe detectar borrados si no hay *deleting"

echo "OK: test-hostinger-rsync-itemize"