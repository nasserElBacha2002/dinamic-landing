#!/usr/bin/env bash
# Verifica que los paths del artifact de deploy Hostinger cubran todo lo que hostinger-rsync.sh sourcea.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENTRY_SCRIPT="${HOSTINGER_RSYNC_ENTRY:-scripts/deploy/hostinger-rsync.sh}"
ARTIFACT_PATHS_FILE="${ARTIFACT_PATHS_FILE:-deploy/hostinger-deploy-artifact-paths.txt}"

die() { echo "::error::$*" >&2; exit 1; }

load_artifact_patterns() {
  local manifest
  if [[ "$ARTIFACT_PATHS_FILE" = /* ]]; then
    manifest="$ARTIFACT_PATHS_FILE"
  else
    manifest="$REPO_ROOT/$ARTIFACT_PATHS_FILE"
  fi
  [ -f "$manifest" ] || die "No existe manifiesto de artifact: $ARTIFACT_PATHS_FILE"
  sed -e 's/\r$//' -e 's/[[:space:]]*$//' "$manifest" | grep -v -e '^#' -e '^$'
}

# Resuelve una ruta repo-relativa a partir de source "$SCRIPT_DIR/..." en un script bajo scripts/deploy/.
resolve_sourced_path() {
  local script_rel=$1
  local ref=$2
  local script_dir
  script_dir="$(dirname "$script_rel")"
  case "$ref" in
    \$SCRIPT_DIR/*) printf '%s/%s\n' "$script_dir" "${ref#\$SCRIPT_DIR/}" ;;
    ./*) printf '%s/%s\n' "$script_dir" "${ref#./}" ;;
    /*) printf '%s\n' "${ref#/}" ;;
    *) printf '%s\n' "$ref" ;;
  esac
}

# Extrae dependencias source/. de un script (solo formas estáticas usadas en este repo).
collect_sourced_paths() {
  local script_rel=$1
  local script_abs="$REPO_ROOT/$script_rel"
  [ -f "$script_abs" ] || die "Script no encontrado: $script_rel"
  grep -E '^[[:space:]]*(source|\.)[[:space:]]+' "$script_abs" | while IFS= read -r line; do
    ref=""
    if [[ "$line" =~ source[[:space:]]+\"([^\"]+)\" ]]; then
      ref="${BASH_REMATCH[1]}"
    elif [[ "$line" =~ source[[:space:]]+\'([^\']+)\' ]]; then
      ref="${BASH_REMATCH[1]}"
    elif [[ "$line" =~ \.[[:space:]]+\"([^\"]+)\" ]]; then
      ref="${BASH_REMATCH[1]}"
    elif [[ "$line" =~ \.[[:space:]]+\'([^\']+)\' ]]; then
      ref="${BASH_REMATCH[1]}"
    else
      die "Línea source no parseable en $script_rel: $line"
    fi
    resolve_sourced_path "$script_rel" "$ref"
  done
}

# Cierre transitivo de dependencias source.
collect_all_sourced_paths() {
  local -a queue=("$ENTRY_SCRIPT")
  local -a seen_deps=()
  local -A visited=()
  local item dep

  while [ "${#queue[@]}" -gt 0 ]; do
    item="${queue[0]}"
    queue=("${queue[@]:1}")
    if [ -n "${visited[$item]+x}" ]; then
      continue
    fi
    visited["$item"]=1
    while IFS= read -r dep; do
      [ -n "$dep" ] || continue
      seen_deps+=("$dep")
      queue+=("$dep")
    done < <(collect_sourced_paths "$item")
  done

  if [ "${#seen_deps[@]}" -eq 0 ]; then
    return 0
  fi
  printf '%s\n' "$(printf '%s\n' "${seen_deps[@]}" | sort -u)"
}

path_covered_by_pattern() {
  local rel=$1
  local pattern=$2
  case "$pattern" in
    */)
      [[ "$rel" == "$pattern"* ]] || [[ "$rel" == "${pattern%/}/"* ]]
      ;;
    *)
      [ "$rel" = "$pattern" ]
      ;;
  esac
}

path_covered() {
  local rel=$1
  shift
  local pattern
  for pattern in "$@"; do
    if path_covered_by_pattern "$rel" "$pattern"; then
      return 0
    fi
  done
  return 1
}

main() {
  local -a patterns=()
  while IFS= read -r line; do
    patterns+=("$line")
  done < <(load_artifact_patterns)

  [ -f "$REPO_ROOT/$ENTRY_SCRIPT" ] || die "Falta script de entrada: $ENTRY_SCRIPT"

  local missing=0
  local dep
  while IFS= read -r dep; do
    [ -n "$dep" ] || continue
    if ! path_covered "$dep" "${patterns[@]}"; then
      echo "::error::Dependencia no cubierta por el artifact: $dep"
      missing=1
    fi
  done < <(collect_all_sourced_paths)

  if [ "$missing" -ne 0 ]; then
    echo "Patrones de artifact evaluados:"
    printf '  - %s\n' "${patterns[@]}"
    die "El artifact de deploy no incluiría todos los scripts necesarios."
  fi

  echo "OK: artifact paths cubren las dependencias source de $ENTRY_SCRIPT"
}

main "$@"