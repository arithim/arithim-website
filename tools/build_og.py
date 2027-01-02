#!/usr/bin/env python3
"""Draw the shared link images (1200 x 630 PNG) with the site's fonts and colours: assets/og/*.png.

Run by hand after a card's words or crop change: python3 tools/build_og.py
It needs a Chrome or Chromium that can take a headless screenshot; set CHROME=/path/to/it if none is found.
Assets are cached for a year, so a changed card needs a new number in its file name here and in the generators.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og"

# name -> (label, headline, crop of a real product screen or report page, or None for plain type)
CARDS = {
    "home-1": ("arithim", "Check a seller’s energy sites before you buy.", None),
    "portfolio-screen-1": ("arithim / portfolio screen", "Each claim in a seller’s site list, set beside the public record.", "assets/evidence/ps-verdicts-phone-1.webp"),
    "sales-guide-1": ("arithim / technical sales guide", "Products ranked for an application, with the basis of each.", "assets/evidence/tsg-rank-phone-1.webp"),
    "site-1": ("arithim", "Arithim Ltd, London", None),
}


def page(label: str, head: str, shot: str | None) -> str:
    fonts = (ROOT / "assets" / "fonts").as_uri()
    img = f'<div class="shot"><img src="{(ROOT / shot).as_uri()}" alt=""></div>' if shot else ""
    return f"""<!DOCTYPE html><meta charset="utf-8"><style>
@font-face {{ font-family: Display; src: url({fonts}/schibsted-grotesk-latin-178967.woff2); font-weight: 400 900; }}
@font-face {{ font-family: Mono; src: url({fonts}/jetbrains-mono-latin-1cd702.woff2); }}
html, body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #070C16; color: #F5F1E8; }}
.copy {{ position: absolute; left: 72px; top: 72px; bottom: 72px; width: {520 if shot else 900}px; display: flex; flex-direction: column; justify-content: space-between; }}
.label {{ font: 26px Mono, monospace; color: #E8A13C; }}
h1 {{ margin: 0; font: 700 {52 if shot else 76}px/1.12 Display, sans-serif; letter-spacing: -0.02em; }}
.foot {{ font: 24px Mono, monospace; color: #9AA3B5; }}
.shot {{ position: absolute; left: 652px; top: 72px; width: 476px; bottom: 0; background: #fff; border-radius: 14px 14px 0 0; overflow: hidden; }}
.shot img {{ display: block; width: 476px; }}
</style><div class="copy"><div class="label">{label}</div><h1>{head}</h1><div class="foot">{'Sample data' if shot else 'arithim.com'}</div></div>{img}"""


def chrome() -> str:
    found = [os.environ.get("CHROME"), shutil.which("chromium"), shutil.which("google-chrome"),
             "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    found += sorted(str(p) for p in Path.home().glob("Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell"))[::-1]
    for c in found:
        if c and Path(c).exists():
            return c
    raise SystemExit("No Chrome found. Set CHROME=/path/to/chrome.")


def shrink(out: Path) -> None:
    """256 colours, which keeps each card under 150 KB. Needs Pillow."""
    from PIL import Image
    Image.open(out).convert("RGB").quantize(256, dither=Image.Dither.NONE).save(out, optimize=True)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    exe = chrome()
    with tempfile.TemporaryDirectory() as tmp:
        for name, card in CARDS.items():
            src = Path(tmp) / f"{name}.html"
            src.write_text(page(*card), encoding="utf-8")
            out = OUT / f"{name}.png"
            subprocess.run([exe, "--headless", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1",
                            "--window-size=1200,630", "--virtual-time-budget=3000", f"--screenshot={out}", src.as_uri()],
                           check=True, capture_output=True, timeout=60)
            shrink(out)
            print(out.relative_to(ROOT), out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
