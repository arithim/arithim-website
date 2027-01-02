import datetime
import sqlite3
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "tools" / "signals"))
import build_lists  # noqa: E402
import report  # noqa: E402


class ReportTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript((ROOT / "migrations-signals" / "0001_signals.sql").read_text())

    def q(self, sql):
        return [dict(r) for r in self.db.execute(sql)]

    def add(self, day, event, page, product="", ref="none", n=1):
        self.db.execute("INSERT INTO signals VALUES (?,?,?,?,?,?)", (day, event, page, product, ref, n))

    def test_report_sums_the_window_and_escapes_cells(self):
        self.add("2027-01-02", "form_sent", "/contact", n=2)
        self.add("2027-01-01", "sample_open", "/", "portfolio-screen", n=3)
        self.add("2027-01-02", "page_view", "/a|b", ref="ai", n=4)
        self.add("2026-12-01", "page_view", "/old", n=9)
        today = datetime.date(2027, 1, 2)
        since = report.since_day(today, 7)
        self.assertEqual(since, "2026-12-27")
        md = report.render(report.gather(self.q, since), since, today, "preview")
        self.assertIn("| /contact | (none) | 2 |", md)
        self.assertIn("| portfolio-screen | 3 | 0 | 0 |", md)
        self.assertIn("| /a\\|b | 4 |", md)
        self.assertIn("| ai | 4 |", md)
        self.assertNotIn("/old", md)

    def test_empty_database(self):
        md = report.render(report.gather(self.q, "2027-01-01"), "2027-01-01", datetime.date(2027, 1, 2), "preview")
        self.assertEqual(md.count("_None._"), 4)

    def test_environment_choice(self):
        self.assertEqual(report.command("x", "preview", False)[-2:], ["--env", "preview"])
        self.assertNotIn("--env", report.command("x", "production", False))


class ListsTest(unittest.TestCase):
    def test_lists_cover_the_pages_and_are_up_to_date(self):
        pages, slugs, owner = build_lists.lists()
        self.assertIn("/", pages)
        self.assertNotIn("/404", pages)
        self.assertIn("portfolio-screen", slugs)
        self.assertEqual(owner["/product-portfolio-screen"], "portfolio-screen")
        self.assertEqual(build_lists.main(["--check"]), 0)


if __name__ == "__main__":
    unittest.main()
