#!/usr/bin/env python3
"""Site audit entrypoint: editorial guardrails + optional dist HTML scan."""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUMMARY_PATH = ROOT / "audit" / "summary.json"


def main() -> int:
    editorial = ROOT / "scripts" / "editorial_scan.py"
    dist = ROOT / "dist"
    cmd = [sys.executable, str(editorial), "--dist", str(dist), "--json", str(SUMMARY_PATH)]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)

    summary: dict = {"generatedAt": datetime.now(timezone.utc).isoformat(), "editorialScanExitCode": proc.returncode}
    if SUMMARY_PATH.exists():
        try:
            summary["editorial"] = json.loads(SUMMARY_PATH.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            summary["editorial"] = {"error": "invalid JSON from editorial_scan"}

    SUMMARY_PATH.parent.mkdir(parents=True, exist_ok=True)
    SUMMARY_PATH.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[audit] Wrote {SUMMARY_PATH.relative_to(ROOT)}")
    return proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())