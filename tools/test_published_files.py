"""Checks on the files as a crawler without JavaScript receives them.

  python3 -m unittest tools/test_published_files.py
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOT_PUBLISHED = {"content", "tools", "docs", "functions", "migrations", ".github", ".wrangler", ".claude", "node_modules"}

# These still fill {{ }} placeholders by script. The forms work on the 2027 rebuild replaces them: delete this
# list, and the check that uses it, once that has merged.
UNFILLED_FOR_NOW = {"contact.html"} | {f"product-{s}.html" for s in (
    "agent-register", "ai-vendor-check", "approval-desk", "bid-desk", "demand-connection-screen", "developer-check",
    "estate", "find-me-a-tender", "front-desk", "grid-claim-check", "home-energy-check", "portfolio-watch",
    "project-office", "restriction-exposure-check", "service-desk-review", "uk-cbam-check", "uk-reach-position-report")}


class RawHtml(unittest.TestCase):
    def test_no_unfilled_placeholders(self):
        bad = []
        for path in ROOT.rglob("*.html"):
            rel = path.relative_to(ROOT)
            if rel.parts[0] in NOT_PUBLISHED or str(rel) in UNFILLED_FOR_NOW:
                continue
            if "{{" in path.read_text(encoding="utf-8"):
                bad.append(str(rel))
        self.assertEqual(sorted(bad), [], "write the words into the HTML: {{ }} is unreadable without JavaScript")


def groups(text):
    """robots.txt as {user agent in lower case: [(allow, path)]}, read as RFC 9309 describes."""
    out, agents, in_rules = {}, [], False
    for line in text.splitlines():
        key, sep, value = line.split("#")[0].partition(":")
        key, value = key.strip().lower(), value.strip()
        if not sep:
            continue
        if key == "user-agent":
            if in_rules:
                agents, in_rules = [], False
            agents.append(value.lower())
            out.setdefault(value.lower(), [])
        elif key in ("allow", "disallow"):
            in_rules = True
            for a in agents:
                out[a].append((key == "allow", value))
    return out


def allowed(rules, agent, path):
    mine = rules.get(agent.lower(), rules.get("*", []))
    hits = [(len(p), allow) for allow, p in mine if p and path.startswith(p)]
    return max(hits)[1] if hits else True  # longest match wins, and allow wins a tie


class Robots(unittest.TestCase):
    TEXT = (ROOT / "robots.txt").read_text(encoding="utf-8")
    SEARCH = ("Googlebot Google-Extended Bingbot OAI-SearchBot ChatGPT-User Claude-SearchBot Claude-User PerplexityBot "
              "Perplexity-User Applebot Amzn-SearchBot Amzn-User Meta-WebIndexer Meta-ExternalFetcher MistralAI-Index "
              "MistralAI-User SomeOtherBot").split()
    TRAINING = ("GPTBot ClaudeBot Amazonbot Applebot-Extended Meta-ExternalAgent MistralAI-Training CCBot Bytespider "
                "cohere-ai cohere-training-data-crawler Coherebot").split()

    def test_search_and_user_requests_may_read_pages_but_not_the_api(self):
        rules = groups(self.TEXT)
        for bot in self.SEARCH:
            with self.subTest(bot=bot):
                self.assertTrue(allowed(rules, bot, "/"))
                self.assertTrue(allowed(rules, bot, "/live-wind-gb"))
                self.assertFalse(allowed(rules, bot, "/api/contact"))

    def test_training_crawlers_may_read_nothing(self):
        rules = groups(self.TEXT)
        for bot in self.TRAINING:
            with self.subTest(bot=bot):
                self.assertFalse(allowed(rules, bot, "/"))
                self.assertFalse(allowed(rules, bot, "/llms-full.txt"))

    def test_one_group_per_crawler_and_a_sitemap(self):
        named = [l.split(":", 1)[1].strip().lower() for l in self.TEXT.splitlines() if l.lower().startswith("user-agent:")]
        self.assertEqual(len(named), len(set(named)))
        self.assertIn("Sitemap: https://arithim.com/sitemap.xml", self.TEXT)


if __name__ == "__main__":
    unittest.main()
