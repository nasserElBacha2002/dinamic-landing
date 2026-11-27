#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/DIN-519-DIN-520/final-corrections"
BASE="$(cat "$OUT/BASE_SHA.txt" 2>/dev/null || echo "9dae9226d12d4d5ab407a8d560492a9f09c9933a")"
mkdir -p "$OUT/evidence/sources" "$OUT/evidence/logs"

DIN520_FILES=(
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
  src/lib/analytics/measurementUrlSanitization.ts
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
  echo "# DIN-520 final corrections diff (BASE=$BASE)"
  echo ""
  for f in "${DIN520_FILES[@]}"; do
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

git -C "$ROOT" diff "$BASE" -- "${DIN520_FILES[@]}" > "$OUT/latest-diff.txt" 2>/dev/null || true
git -C "$ROOT" diff --stat "$BASE" -- "${DIN520_FILES[@]}" > "$OUT/latest-diffstat.txt" 2>/dev/null || true

{
  git -C "$ROOT" status -sb
  echo "---"
  git -C "$ROOT" rev-parse HEAD
  echo "---"
  echo "DIN-520 files in evidence:"
  printf '%s\n' "${DIN520_FILES[@]}"
} > "$OUT/latest-status.txt"

cp "$OUT/latest-status.txt" "$OUT/corrections-status.txt" 2>/dev/null || cp "$OUT/latest-status.txt" "$OUT/latest-status.txt"

for f in "${DIN520_FILES[@]}"; do
  if [[ -f "$ROOT/$f" ]]; then
    mkdir -p "$OUT/evidence/sources/$(dirname "$f")"
    cp "$ROOT/$f" "$OUT/evidence/sources/$f"
  fi
done

wc -l < "$OUT/corrections-diff.txt" | xargs echo "corrections-diff lines:" >> "$OUT/latest-diffstat.txt"

echo "Final evidence: $OUT"