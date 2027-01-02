"""Reads content/catalogue.json and content/products.json and flattens them for the products page, the header menu and the discovery files."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load() -> list[dict]:
    """Groups in order, each with id, name, lead and items. Items are resolved to name, url, status, audience, summary and price."""
    cat = json.loads((ROOT / "content" / "catalogue.json").read_text(encoding="utf-8"))
    prods = {p["slug"]: p for p in json.loads((ROOT / "content" / "products.json").read_text(encoding="utf-8"))}

    def resolve(item: dict) -> dict:
        if "slug" in item:
            p = prods[item["slug"]]
            return {"name": p["name"], "url": f"product-{p['slug']}.html", "status": item["status"], "audience": p["audience"], "summary": p["card_summary"], "price": p.get("card_price", "")}
        return item

    return [{**g, "items": [resolve(i) for i in g["items"]]} for g in cat["groups"]]


def also() -> list[dict]:
    """Our job search sites, named in one line at the end of the products page."""
    return json.loads((ROOT / "content" / "catalogue.json").read_text(encoding="utf-8"))["also"]


def flat(groups: list[dict]) -> list[dict]:
    return [i for g in groups for i in g["items"]]
