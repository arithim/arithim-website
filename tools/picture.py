"""<picture> markup for the screenshots and report crops in assets/evidence: a phone crop and a wide one, AVIF then WebP.

Sizes are written into the function calls, so the page keeps its shape while an image loads.
"""
from __future__ import annotations

import html

BASE = "assets/evidence/"
PHONE = "(max-width: 700px)"


def figure(name: str, size: tuple[int, int], phone: tuple[int, int], alt: str, caption: str, title: str = "") -> str:
    def source(file: str, kind: str, wh: tuple[int, int], media: str = "") -> str:
        m = f' media="{media}"' if media else ""
        return f'<source{m} type="image/{kind}" srcset="{BASE}{file}.{kind}" width="{wh[0]}" height="{wh[1]}">'

    head = f"<h3>{html.escape(title)}</h3>" if title else ""
    return (f'<figure class="ev-fig">{head}<picture>'
            f'{source(f"{name}-phone-1", "avif", phone, PHONE)}{source(f"{name}-phone-1", "webp", phone, PHONE)}{source(f"{name}-1", "avif", size)}'
            f'<img src="{BASE}{name}-1.webp" width="{size[0]}" height="{size[1]}" alt="{html.escape(alt, quote=True)}" loading="lazy" decoding="async">'
            f'</picture><figcaption>{html.escape(caption)}</figcaption></figure>')
