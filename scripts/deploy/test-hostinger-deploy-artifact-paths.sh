#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
VERIFY="$SCRIPT_DIR/verify-hostinger-deploy-artifact-paths.sh"
MANIFEST="$REPO_ROOT/deploy/hostinger-deploy-artifact-paths.txt"
WORKFLOW="$REPO_ROOT/.github/workflows/deploy-hostinger.yml"

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

[ -x "$VERIFY" ] || chmod +x "$VERIFY"

[ -f "$MANIFEST" ] || fail "falta manifiesto $MANIFEST"
while IFS= read -r path_line; do
  grep -Fq "$path_line" "$WORKFLOW" || fail "manifiesto no reflejado en deploy-hostinger.yml: $path_line"
done < <(sed -e 's/\r$//' "$MANIFEST" | grep -v -e '^#' -e '^$')

# Con el manifiesto (scripts/deploy/ completo) debe pasar.
( cd "$REPO_ROOT" && bash "$VERIFY" ) || fail "verificación con paths por defecto"

# Simula el artifact roto de PR #6 (solo el .sh suelto, sin el resto del directorio).
BAD_PATHS="$(mktemp)"
trap 'rm -f "$BAD_PATHS"' EXIT
cat > "$BAD_PATHS" <<'EOF'
dist/
deploy/hostinger-rsync-paths.txt
scripts/deploy/hostinger-rsync.sh
EOF

if ( cd "$REPO_ROOT" && ARTIFACT_PATHS_FILE="$BAD_PATHS" bash "$VERIFY" ); then
  fail "debería fallar cuando falta hostinger-rsync-itemize.sh en el artifact"
fi

echo "OK: test-hostinger-deploy-artifact-paths"