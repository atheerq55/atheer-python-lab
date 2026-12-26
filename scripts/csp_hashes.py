#!/usr/bin/env python3
"""Generate/verify CSP sha256 hashes for inline scripts in index.html.

Usage:
  python3 scripts/csp_hashes.py           # check only (CI / pre-publish gate)
  python3 scripts/csp_hashes.py --write   # regenerate hashes in the CSP meta

Run --write after ANY edit to an inline <script> in index.html, then check.
This never weakens the policy: it only replaces the sha256 tokens in
script-src with the exact hashes of the current inline scripts.
"""
import base64
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
INLINE_RE = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S | re.I)
HASH_RE = re.compile(r"'sha256-[A-Za-z0-9+/=]+'")


def inline_hashes(text: str) -> list[str]:
    return [
        "'sha256-" + base64.b64encode(hashlib.sha256(body.encode()).digest()).decode() + "'"
        for body in INLINE_RE.findall(text)
    ]


def csp_hashes(text: str) -> list[str]:
    meta = re.search(r'http-equiv="Content-Security-Policy"', text)
    if not meta:
        return []
    start = text.rfind('content="', 0, meta.start())
    end = text.find('"', start + 9)
    return HASH_RE.findall(text[start:end])


def main() -> int:
    text = INDEX.read_text(encoding="utf-8")
    expected = inline_hashes(text)
    current = csp_hashes(text)
    if "--write" in sys.argv:
        if current == expected:
            print(f"OK: {len(expected)} CSP inline-script hashes already current.")
            return 0
        # Replace the hash run inside script-src, preserving every other directive.
        def repl(m: re.Match) -> str:
            return "script-src 'self' " + " ".join(expected) + " "
        new, n = re.subn(r"script-src 'self'(?: 'sha256-[A-Za-z0-9+/=]+')+ ", repl, text, count=1)
        if n != 1:
            print("FAILED: could not locate script-src hash run in index.html CSP meta.")
            return 1
        INDEX.write_text(new, encoding="utf-8")
        print(f"WROTE: {len(expected)} CSP inline-script hashes regenerated in index.html.")
        return 0
    if current != expected:
        print("FAILED: CSP inline-script hashes are stale; the browser will block the engine.")
        print(f"  in CSP : {current}")
        print(f"  actual : {expected}")
        print("  fix    : python3 scripts/csp_hashes.py --write")
        return 1
    print(f"OK: {len(expected)} CSP inline-script hashes match index.html.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
