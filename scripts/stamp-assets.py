#!/usr/bin/env python3
"""Cache-bust local CSS/JS: rewrite href/src="x.css" to "x.css?v=<content hash>" in every HTML file.

Run in CI on the deploy copy, just before upload. Source files stay unstamped.
Usage: python3 scripts/stamp-assets.py src
"""
import hashlib
import re
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
ref = re.compile(r'\b(href|src)="(?!https?:|//|data:)([^"?#]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"')
digests = {}


def digest(path):
    if path not in digests:
        digests[path] = hashlib.sha256(path.read_bytes()).hexdigest()[:10] if path.is_file() else None
    return digests[path]


stamped = 0
for html in root.rglob("*.html"):
    text = html.read_text()

    def stamp(m):
        global stamped
        url = m.group(2)
        target = (root / url.lstrip("/")) if url.startswith("/") else (html.parent / url)
        h = digest(target.resolve())
        if not h:
            return m.group(0)
        stamped += 1
        return f'{m.group(1)}="{url}?v={h}"'

    new = ref.sub(stamp, text)
    if new != text:
        html.write_text(new)
print(f"stamped {stamped} references across {len(digests)} assets")
