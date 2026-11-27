#!/bin/bash
# DIN-519: Lighthouse lab runs (production or vite preview). GTM stays enabled.
set -euo pipefail
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin:$PATH"
CHROME="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
LH=(npx --yes lighthouse@12.8.2)
OUT="${1:-DIN-519-DIN-520/phase-2-corrections/evidence/lighthouse}"
BASE_URL="${LIGHTHOUSE_BASE_URL:-https://dinamicsystems.com}"
HOME_URL="${BASE_URL%/}/"
SERVICE_URL="${BASE_URL%/}/servicios/inventarios-fisicos/"
LOG="${OUT%/}/run.log"
EXPECTED=(
  home-mobile-1.json home-mobile-2.json home-mobile-3.json
  home-desktop-1.json home-desktop-2.json home-desktop-3.json
  service-mobile-1.json service-mobile-2.json service-mobile-3.json
  service-desktop-1.json service-desktop-2.json service-desktop-3.json
)

mkdir -p "$OUT"
: >"$LOG"
{
  echo "started $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "base_url=$BASE_URL"
  "${LH[@]}" --version
  "$CHROME" --version
} | tee -a "$LOG"

run_one() {
  local url="$1"
  local preset="$2"
  local slug="$3"
  local n="$4"
  local dest="$OUT/${slug}-${preset}-${n}.json"
  echo "RUN $slug $preset $n $(date -u +%H:%M:%S)" | tee -a "$LOG"
  local lh_status=0
  if [[ "$preset" == "desktop" ]]; then
    "${LH[@]}" "$url" \
      --chrome-path="$CHROME" \
      --chrome-flags="--headless=new --disable-gpu --no-first-run" \
      --preset=desktop \
      --only-categories=performance \
      --throttling-method=simulate \
      --output=json \
      --output-path="$dest" \
      --quiet >>"$LOG" 2>&1 || lh_status=$?
  else
    "${LH[@]}" "$url" \
      --chrome-path="$CHROME" \
      --chrome-flags="--headless=new --disable-gpu --no-first-run" \
      --form-factor=mobile \
      --screenEmulation.mobile \
      --only-categories=performance \
      --throttling-method=simulate \
      --output=json \
      --output-path="$dest" \
      --quiet >>"$LOG" 2>&1 || lh_status=$?
  fi
  echo "EXIT $slug $preset $n $lh_status" | tee -a "$LOG"
  if [[ "$lh_status" -ne 0 ]]; then
    echo "Lighthouse failed for $dest" | tee -a "$LOG"
    exit "$lh_status"
  fi
  if [[ ! -s "$dest" ]]; then
    echo "Missing or empty report: $dest" | tee -a "$LOG"
    exit 1
  fi
}

for n in 1 2 3; do
  run_one "$HOME_URL" mobile home "$n"
  run_one "$HOME_URL" desktop home "$n"
  run_one "$SERVICE_URL" mobile service "$n"
  run_one "$SERVICE_URL" desktop service "$n"
done

for f in "${EXPECTED[@]}"; do
  if [[ ! -s "$OUT/$f" ]]; then
    echo "Expected report missing: $OUT/$f" | tee -a "$LOG"
    exit 1
  fi
done

echo "finished $(date -u +%Y-%m-%dT%H:%M:%SZ)" | tee -a "$LOG"