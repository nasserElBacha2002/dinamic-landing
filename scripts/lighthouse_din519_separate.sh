#!/bin/bash
# DIN-519: Lighthouse per URL with a fresh preview server (no shared batch across pages).
set -euo pipefail
PHASE="${1:?phase label e.g. main-before or branch-after}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/evidence/lighthouse-$PHASE"
CHROME="${CHROME_PATH:-/usr/local/bin/google-chrome}"
LH=(npx --yes lighthouse@12.8.2)
PORT=4173
PREVIEW_LOG="/tmp/din519-preview-$PHASE.log"

mkdir -p "$OUT"

start_preview() {
  pkill -f "vite preview.*$PORT" 2>/dev/null || true
  sleep 1
  : >"$PREVIEW_LOG"
  (cd "$ROOT" && npm run preview -- --host 127.0.0.1 --port "$PORT" >>"$PREVIEW_LOG" 2>&1 &)
  for _ in $(seq 1 30); do
    if curl -sf "http://127.0.0.1:$PORT/" >/dev/null; then
      return 0
    fi
    sleep 0.5
  done
  echo "preview failed to start" >&2
  cat "$PREVIEW_LOG" >&2
  exit 1
}

stop_preview() {
  pkill -f "vite preview.*$PORT" 2>/dev/null || true
  sleep 1
}

run_three() {
  local url="$1"
  local slug="$2"
  local preset="$3"
  local n
  for n in 1 2 3; do
    local dest="$OUT/${slug}-${preset}-${n}.json"
  echo "RUN $PHASE $slug $preset $n"
  if [[ "$preset" == "desktop" ]]; then
      "${LH[@]}" "$url" \
        --chrome-path="$CHROME" \
        --chrome-flags="--headless=new --disable-gpu" \
        --preset=desktop \
        --only-categories=performance \
        --throttling-method=simulate \
        --output=json \
        --output-path="$dest" \
        --quiet
    else
      "${LH[@]}" "$url" \
        --chrome-path="$CHROME" \
        --chrome-flags="--headless=new --disable-gpu" \
        --form-factor=mobile \
        --screenEmulation.mobile \
        --only-categories=performance \
        --throttling-method=simulate \
        --output=json \
        --output-path="$dest" \
        --quiet
    fi
  done
}

measure_page() {
  local slug="$1"
  local path="$2"
  start_preview
  run_three "http://127.0.0.1:$PORT${path}" "$slug" mobile
  run_three "http://127.0.0.1:$PORT${path}" "$slug" desktop
  stop_preview
}

measure_page home /
measure_page service /servicios/inventarios-fisicos/

echo "finished $PHASE $(date -u +%Y-%m-%dT%H:%M:%SZ)"