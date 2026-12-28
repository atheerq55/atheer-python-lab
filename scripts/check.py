#!/usr/bin/env python3
"""فحص أساسي لمعمل Python: ملفات مطلوبة وروابط داخلية.

Basic checks for the Python lab: required files and internal links.
Run from the repository root:  python3 scripts/check.py
Exits non-zero and prints every problem found.
"""
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "index.html",
    "home.html",
    "CURRICULUM.md",
    "EXERCISES.md",
    "CITATION.cff",
    "LICENSE",
]

# RESEARCH.md is linked from README.md ahead of its upload; remove it from
# this allowlist once the file lands so the link is checked like the rest.
PENDING_FILES = {"RESEARCH.md"}

# qudrat.html is the separate Qudrat lab (with its own classroom); its
# links are out of scope for the open, no-registration Python lab checks.
EXCLUDED_SOURCES = {"qudrat.html"}

# This repository's published URLs map back to local files; links to the
# separate SQL lab (or anywhere else) are external and not checked here.
PAGES_PREFIX = "https://atheerq55.github.io/atheer-python-lab"
BLOB_PREFIX = "https://github.com/atheerq55/atheer-python-lab/blob/main/"

LINK_RE = re.compile(r'(?:href|src)="([^"]+)"|\]\(([^)\s]+)\)')

# Values built at runtime are not literal links and cannot be resolved
# statically: JS template interpolations (href="${esc(m.link)}", where the
# URL comes from stored meeting/session data), String.replace substitution
# tokens (href="$2", filled from the matched content link), and JS string
# concatenation (href="'+s.url+'", where the URL comes from profile data),
# and comma / += fragments of minified library code captured mid-string by
# LINK_RE (the QR library inside certificate.html and tachseeli.html, whose
# createDataURL code contains '",x+="'-style chunks that are not links).
DYNAMIC_RE = re.compile(r"\$\{|\$\d+|\$&|\$`|\$'|'\s*\+|\+\s*'|\s*,|\+=\s*")


def is_dynamic(url: str) -> bool:
    return bool(DYNAMIC_RE.search(url))


def local_target(url: str, source: Path):
    """Return the repo-relative path a link points to, or None to skip it."""
    url = url.strip()
    if not url or url.startswith(("#", "mailto:", "tel:", "data:", "javascript:")):
        return None
    if url.startswith(PAGES_PREFIX):
        rest = url[len(PAGES_PREFIX):].split("#")[0].split("?")[0].strip("/")
        return rest or "index.html"
    if url.startswith(BLOB_PREFIX):
        return unquote(url[len(BLOB_PREFIX):].split("#")[0])
    if urlparse(url).scheme:  # any other absolute URL is external
        return None
    path = unquote(url.split("#")[0].split("?")[0])
    if not path:
        return None
    return str((source.parent / path).resolve().relative_to(ROOT.resolve())) \
        if (source.parent / path).resolve().is_relative_to(ROOT.resolve()) else path


def exists(rel: str) -> bool:
    target = ROOT / rel
    if target.is_dir():
        return (target / "index.html").is_file()
    return target.is_file()


def main() -> int:
    problems = []

    # CSP gate: stale inline-script hashes silently block the Python engine
    # in the browser (review 2026-12-26). Fail CI/pre-publish instead.
    csp = subprocess.run([sys.executable, str(ROOT / "scripts" / "csp_hashes.py")],
                         capture_output=True, text=True)
    print(csp.stdout.strip())
    if csp.returncode != 0:
        problems.append("stale CSP inline-script hashes in index.html "
                        "(run: python3 scripts/csp_hashes.py --write)")

    for name in REQUIRED_FILES:
        if not (ROOT / name).is_file():
            problems.append(f"missing required file: {name}")

    checked = 0
    dynamic = 0
    sources = [p for p in sorted(ROOT.glob("*.html")) + sorted(ROOT.glob("*.md"))
               if p.name not in EXCLUDED_SOURCES]
    for source in sources:
        text = source.read_text(encoding="utf-8", errors="replace")
        for match in LINK_RE.finditer(text):
            url = match.group(1) or match.group(2)
            if is_dynamic(url):
                dynamic += 1
                continue
            rel = local_target(url, source)
            if rel is None or rel in PENDING_FILES:
                continue
            checked += 1
            if not exists(rel):
                problems.append(f"{source.name}: broken internal link {url!r} -> {rel}")

    if problems:
        print("FAILED:")
        for problem in problems:
            print(f"  - {problem}")
        return 1
    print(f"OK: {len(REQUIRED_FILES)} required files present, "
          f"{checked} internal links checked, "
          f"{dynamic} dynamic links recognized (runtime-built, not static).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
