#!/usr/bin/env bash
# DIN-568 — npm audit, gitleaks, Trivy fs/image (local parity with CI security-audit job).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

GITLEAKS_VERSION="${GITLEAKS_VERSION:-8.24.2}"
TRIVY_VERSION="${TRIVY_VERSION:-0.63.0}"
EVIDENCE_DIR="${SECURITY_EVIDENCE_DIR:-$ROOT/DIN-568-evidence/audits}"
IMAGE_TAG="${SECURITY_AUDIT_IMAGE_TAG:-dinamic-landing:audit}"

mkdir -p "$EVIDENCE_DIR"

redact_report() {
  local src="$1"
  local dest="$2"
  python3 - "$src" "$dest" <<'PY'
import json, re, sys
src, dest = sys.argv[1], sys.argv[2]
try:
    data = open(src, encoding="utf-8").read()
    obj = json.loads(data)
    text = json.dumps(obj, ensure_ascii=False, indent=2)
except Exception:
    text = open(src, encoding="utf-8").read()
text = re.sub(r"[A-Za-z0-9+/]{20,}={0,2}", "[REDACTED_B64]", text)
text = re.sub(r"(?i)(api[_-]?key|token|password|secret)\s*[:=]\s*['\"]?[^'\"\s]+", r"\1=[REDACTED]", text)
open(dest, "w", encoding="utf-8").write(text)
PY
}

echo "[security-audit] npm ci (dev) for reproducible tree"
npm ci

echo "[security-audit] npm audit (prod deps, HIGH+)"
npm audit --omit=dev --audit-level=high
npm audit --omit=dev --json >"$EVIDENCE_DIR/npm-audit-prod.json" || true
redact_report "$EVIDENCE_DIR/npm-audit-prod.json" "$EVIDENCE_DIR/npm-audit-prod.redacted.json"

if command -v gitleaks >/dev/null 2>&1; then
  GITLEAKS_BIN="$(command -v gitleaks)"
else
  CACHE_DIR="${HOME}/.cache/dinamic-landing-gitleaks"
  mkdir -p "$CACHE_DIR"
  GITLEAKS_BIN="$CACHE_DIR/gitleaks"
  if [[ ! -x "$GITLEAKS_BIN" ]]; then
    ARCH="$(uname -m)"
    case "$ARCH" in
      arm64|aarch64) GITLEAKS_ARCH="arm64" ;;
      *) GITLEAKS_ARCH="x64" ;;
    esac
    URL="https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_${GITLEAKS_ARCH}.tar.gz"
    if [[ "$(uname -s)" == "Darwin" ]]; then
      URL="https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_darwin_${GITLEAKS_ARCH}.tar.gz"
    fi
    curl -fsSL "$URL" | tar -xz -C "$CACHE_DIR" gitleaks
    chmod +x "$GITLEAKS_BIN"
  fi
fi

echo "[security-audit] gitleaks $GITLEAKS_VERSION"
"$GITLEAKS_BIN" version
"$GITLEAKS_BIN" detect --source "$ROOT" --config "$ROOT/.gitleaks.toml" --redact \
  --report-path "$EVIDENCE_DIR/gitleaks.json" --report-format json --exit-code 1
redact_report "$EVIDENCE_DIR/gitleaks.json" "$EVIDENCE_DIR/gitleaks.redacted.json"

if command -v trivy >/dev/null 2>&1; then
  TRIVY_BIN="$(command -v trivy)"
else
  echo "[security-audit] Trivy not installed; install v${TRIVY_VERSION} for local parity (CI installs via aquasecurity/setup-trivy)." >&2
  exit 1
fi

echo "[security-audit] trivy fs"
"$TRIVY_BIN" fs --scanners vuln --severity HIGH,CRITICAL --exit-code 1 \
  --format json --output "$EVIDENCE_DIR/trivy-fs.json" "$ROOT"
redact_report "$EVIDENCE_DIR/trivy-fs.json" "$EVIDENCE_DIR/trivy-fs.redacted.json"

if command -v docker >/dev/null 2>&1; then
  echo "[security-audit] docker build + trivy image"
  docker build -t "$IMAGE_TAG" "$ROOT"
  "$TRIVY_BIN" image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 \
    --format json --output "$EVIDENCE_DIR/trivy-image.json" "$IMAGE_TAG"
  redact_report "$EVIDENCE_DIR/trivy-image.json" "$EVIDENCE_DIR/trivy-image.redacted.json"
else
  echo "[security-audit] docker not available — skipping image scan" >&2
fi

echo "[security-audit] OK"