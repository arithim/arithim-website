#!/usr/bin/env python3
"""Write the lists of pages and products that /api/signal will count.

    python3 tools/signals/build_lists.py [--check]

Pages are the .html files in the site root (not 404.html). Products are the slugs in content/products.json,
the product-*.html pages and the Technical Sales Guide. Run it after adding or removing a page.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "functions" / "_lib" / "signal-lists.generated.js"
GUIDE = "technical-sales-guide"


def lists(root=ROOT):
    pages, owner = [], {}
    slugs = {p["slug"] for p in json.loads((root / "content" / "products.json").read_text(encoding="utf-8"))} | {GUIDE}
    for f in sorted(root.glob("*.html")):
        name = f.stem
        if name == "404":
            continue
        path = "/" if name == "index" else "/" + name
        pages.append(path)
        if name.startswith("product-"):
            owner[path] = name[len("product-"):]
            slugs.add(owner[path])
        elif name.startswith(GUIDE):
            owner[path] = GUIDE
    return pages, sorted(slugs), owner


def render(root=ROOT):
    pages, slugs, owner = lists(root)
    j = lambda v: json.dumps(v, indent=1)
    return ("// Written by tools/signals/build_lists.py. Do not edit.\n"
            f"export const PAGES = {j(pages)};\n"
            f"export const PRODUCTS = {j(slugs)};\n"
            f"export const PAGE_PRODUCTS = {j(owner)};\n")


def main(argv):
    text = render()
    fresh = OUT.exists() and OUT.read_text(encoding="utf-8") == text
    if "--check" in argv:
        print("ok: signal lists are up to date" if fresh else "stale: run python3 tools/signals/build_lists.py")
        return 0 if fresh else 1
    if not fresh:
        OUT.write_text(text, encoding="utf-8")
    print("nothing to change" if fresh else f"wrote: {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
