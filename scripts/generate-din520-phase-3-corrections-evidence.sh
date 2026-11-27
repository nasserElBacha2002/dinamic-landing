#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/DIN-519-DIN-520/phase-3-corrections"
BASE="$(cat "$OUT/BASE_SHA.txt" 2>/dev/null || echo "9dae9226d12d4d5ab407a8d560492a9f09c9933a")"
mkdir -p "$OUT/evidence/sources"

# DIN-520 scope (código + tests medición); excluye fuentes/asset DIN-519 salvo toques compartidos.
DIN520_TRACKED=(
  server/index.ts
  src/lib/submitContactConsultation.ts
  src/components/sections/ContactSection.tsx
  src/components/consent/CookieConsentBanner.tsx
  src/components/consent/CookieConsentContext.tsx
  src/components/consent/CookiePreferencesPanel.tsx
  src/components/consent/CookieSettingsFooterLink.tsx
  src/components/analytics/SpaPageViewTracker.tsx
  src/lib/analytics/consentPolicy.ts
  src/lib/analytics/leadMeasurement.ts
  src/lib/analytics/measurementCookies.ts
  src/lib/analytics/spaPageView.ts
  src/lib/analytics/gtm.ts
  src/lib/analytics/consent.ts
  src/layouts/SiteLayout.tsx
  src/AppProviders.tsx
  src/components/layout/Footer.tsx
  tests/measurement-din520.spec.ts
  tests/ssg-smoke.spec.ts
)

{
  echo "# DIN-520 phase-3.1 corrections diff (BASE=$BASE)"
  echo ""
  for f in "${DIN520_TRACKED[@]}"; do
    if git -C "$ROOT" show "$BASE:$f" &>/dev/null; then
      git -C "$ROOT" diff "$BASE" -- "$f" || true
    elif [[ -f "$ROOT/$f" ]]; then
      echo "diff --git a/$f b/$f"
      echo "new file mode 100644"
      git -C "$ROOT" diff --no-index /dev/null "$ROOT/$f" | tail -n +2 || true
    fi
    echo ""
  done
} > "$OUT/corrections-diff.txt"

{
  git -C "$ROOT" diff --stat "$BASE" -- "${DIN520_TRACKED[@]}" 2>/dev/null || true
  echo "---"
  wc -l < "$OUT/corrections-diff.txt" | xargs echo "corrections-diff.txt lines:"
} > "$OUT/corrections-diffstat.txt"

git -C "$ROOT" diff "$BASE" -- "${DIN520_TRACKED[@]}" > "$OUT/latest-diff.txt" 2>/dev/null || true
git -C "$ROOT" diff --stat "$BASE" -- "${DIN520_TRACKED[@]}" > "$OUT/latest-diffstat.txt" 2>/dev/null || true

{
  git -C "$ROOT" status -sb
  echo "---"
  git -C "$ROOT" rev-parse HEAD
} > "$OUT/corrections-status.txt"

cp "$OUT/corrections-status.txt" "$OUT/latest-status.txt"

for f in "${DIN520_TRACKED[@]}"; do
  if [[ -f "$ROOT/$f" ]]; then
    mkdir -p "$OUT/evidence/sources/$(dirname "$f")"
    cp "$ROOT/$f" "$OUT/evidence/sources/$f"
  fi
done

echo "Evidence written under $OUT"