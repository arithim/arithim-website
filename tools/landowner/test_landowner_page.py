"""The free check block in tools/build_product_pages.py, and the thank-you page."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import build_legal_pages as legal
import build_product_pages as pages

PRODUCTS = json.loads((ROOT / "content" / "products.json").read_text(encoding="utf-8"))
LINK = "https://buy.stripe.com/test_abc"


def landowner(link: str) -> str:
    p = next(x for x in PRODUCTS if x["slug"] == "landowner-check")
    return pages.render({**p, "preview": {**p["preview"], "payment_link": link}}, PRODUCTS)


class LandownerPage(unittest.TestCase):
    def test_box_price_and_live_region(self):
        page = landowner(LINK)
        self.assertIn('<label for="lc-postcode">', page)
        self.assertIn('id="lc-result" class="ah-lc-result" aria-live="polite"', page)
        self.assertIn("£195. No VAT is added.", page)
        self.assertIn("by the end of the next working day", page)
        self.assertNotIn("excluding VAT", page)
        self.assertNotIn("three working days", page)
        self.assertNotIn("Order now", page)
        self.assertIn('src="/landowner-check.js?v=', page)

    def test_link_set(self):
        page = landowner(LINK)
        self.assertIn(f'data-pay-link="{LINK}"', page)
        self.assertIn("Stripe takes the payment", page)

    def test_link_empty_keeps_the_email_order_and_does_not_promise_card_payment(self):
        page = landowner("")
        self.assertIn('data-pay-link=""', page)
        self.assertIn('data-mail="mailto:hello@arithim.com?subject=Landowner%20check%20order', page)
        self.assertNotIn("Stripe", page)
        self.assertNotIn("by card", page)

    def test_no_name_on_the_postcode_input(self):
        # With no name attribute a submit without JavaScript cannot put the postcode in the address bar.
        tag = landowner(LINK).split('<input id="lc-postcode"')[1].split(">")[0]
        self.assertNotIn("name=", tag)

    def test_other_products_are_unchanged(self):
        other = next(x for x in PRODUCTS if x["slug"] == "site-feasibility-report")
        page = pages.render(other, PRODUCTS)
        self.assertNotIn("lc-postcode", page)
        self.assertNotIn("landowner-check.js", page)


class ThankYouPage(unittest.TestCase):
    def test_noindex_and_left_out_of_discovery(self):
        data = json.loads((ROOT / "content" / "legal.json").read_text(encoding="utf-8"))["pages"]
        page = legal.render(next(p for p in data if p["slug"] == "landowner-check-thank-you"))
        self.assertIn('<meta name="robots" content="noindex">', page)
        self.assertIn("by the end of the next working day", page)
        self.assertIn("14 days", page)
        self.assertNotIn("LAST UPDATED", page)
        for name in ("sitemap.xml", "llms.txt", "llms-full.txt"):
            self.assertNotIn("landowner-check-thank-you", (ROOT / name).read_text(encoding="utf-8"), name)


if __name__ == "__main__":
    unittest.main()
