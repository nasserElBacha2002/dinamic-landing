#!/usr/bin/env python3
"""DIN-518: detect editorial guardrail phrases in published copy."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"

BANNED = (
    "no documentad",
    "claims",
    "no se afirma",
    "inventad",
)

# Skip dev-only comments, not rendered HTML.
SKIP_FILES = {SRC / "content" / "home" / "faq.ts"}


def strip_ts_comments(text: str) -> str:
    text = re.sub(r"/\*[\s\S]*?\*/", "", text)
    text = re.sub(r"//[^\n]*", "", text)
    return text


def iter_strings_from_ts(path: Path) -> list[tuple[int, str]]:
    raw = path.read_text(encoding="utf-8")
    raw = strip_ts_comments(raw)
    lines: list[tuple[int, str]] = []
    for i, line in enumerate(raw.splitlines(), start=1):
        for match in re.finditer(r"(?:'([^']*)'|\"([^\"]*)\")", line):
            s = match.group(1) if match.group(1) is not None else match.group(2)
            if s.strip():
                lines.append((i, s))
    return lines


def scan_routes_descriptions() -> list[dict]:
    path = SRC / "routes.ts"
    text = strip_ts_comments(path.read_text(encoding="utf-8"))
    findings: list[dict] = []
    in_description = False
    for i, line in enumerate(text.splitlines(), start=1):
        if re.search(r"\bdescription\s*:", line):
            in_description = True
        if in_description:
            for match in re.finditer(r"'([^']*)'", line):
                value = match.group(1)
                if len(value) < 20:
                    continue
                lower = value.lower()
                for phrase in BANNED:
                    if phrase in lower:
                        findings.append(
                            {
                                "file": str(path.relative_to(ROOT)),
                                "line": i,
                                "field": "seo.description",
                                "phrase": phrase,
                                "snippet": value[:120],
                            }
                        )
            if ");" in line or line.strip().endswith(","):
                in_description = False
    return findings


def scan_blog_md() -> list[dict]:
    blog_dir = SRC / "content" / "blog" / "posts"
    if not blog_dir.is_dir():
        return []
    findings: list[dict] = []
    for path in sorted(blog_dir.glob("*.md")):
        for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
            lower = line.lower()
            for phrase in BANNED:
                if phrase in lower:
                    findings.append(
                        {
                            "file": str(path.relative_to(ROOT)),
                            "line": line_no,
                            "field": "markdown",
                            "phrase": phrase,
                            "snippet": line.strip()[:120],
                        }
                    )
    return findings


def scan_content_ts() -> list[dict]:
    findings: list[dict] = []
    for path in sorted(SRC.glob("content/**/*.ts")):
        if path in SKIP_FILES:
            continue
        for line_no, s in iter_strings_from_ts(path):
            lower = s.lower()
            for phrase in BANNED:
                if phrase in lower:
                    findings.append(
                        {
                            "file": str(path.relative_to(ROOT)),
                            "line": line_no,
                            "field": "content",
                            "phrase": phrase,
                            "snippet": s[:120],
                        }
                    )
    return findings


def scan_dist_html(dist: Path) -> list[dict]:
    if not dist.is_dir():
        return []
    findings: list[dict] = []
    for html_path in sorted(dist.rglob("index.html")):
        text = html_path.read_text(encoding="utf-8", errors="replace")
        lower = text.lower()
        for phrase in BANNED:
            if phrase in lower:
                findings.append(
                    {
                        "file": str(html_path.relative_to(ROOT)),
                        "line": None,
                        "field": "html",
                        "phrase": phrase,
                        "snippet": phrase,
                    }
                )
    return findings


def meta_lengths_routes() -> list[dict]:
    path = SRC / "routes.ts"
    text = strip_ts_comments(path.read_text(encoding="utf-8"))
    lengths: list[dict] = []
    for match in re.finditer(
        r"id:\s*'([^']+)'[\s\S]*?description:\s*\n\s*'([^']+)'", text
    ):
        route_id, desc = match.group(1), match.group(2)
        lengths.append(
            {"routeId": route_id, "length": len(desc), "ok": 120 <= len(desc) <= 155}
        )
    return lengths


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--dist",
        type=Path,
        default=ROOT / "dist",
        help="Also scan prerendered HTML under this directory (if it exists).",
    )
    parser.add_argument(
        "--json",
        type=Path,
        default=None,
        help="Optional path to write full report JSON.",
    )
    args = parser.parse_args()

    findings = (
        scan_routes_descriptions()
        + scan_content_ts()
        + scan_blog_md()
        + scan_dist_html(args.dist)
    )
    report = {
        "bannedPhrases": list(BANNED),
        "findingCount": len(findings),
        "findings": findings,
        "metaDescriptionLengths": meta_lengths_routes(),
    }

    if args.json:
        args.json.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if findings:
        print("[editorial_scan] FAIL: banned editorial phrases found:", file=sys.stderr)
        for f in findings:
            loc = f"{f['file']}:{f['line'] or '?'}"
            print(f"  - {loc} ({f['phrase']}) {f['snippet']!r}", file=sys.stderr)
        return 1

    bad_meta = [m for m in report["metaDescriptionLengths"] if not m["ok"]]
    if bad_meta:
        print("[editorial_scan] WARN: meta descriptions outside 120–155 chars:", file=sys.stderr)
        for m in bad_meta:
            print(f"  - {m['routeId']}: {m['length']}", file=sys.stderr)

    print(f"[editorial_scan] OK: no banned phrases ({len(report['metaDescriptionLengths'])} route metas checked)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())