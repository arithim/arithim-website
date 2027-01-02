#!/usr/bin/env python3
"""Print the visit counts as Markdown. Standard library only.

    python3 tools/signals/report.py [--env preview|production] [--days 7]

Reads the SIGNALS_DB database with wrangler. --local reads the database that `wrangler pages dev` wrote
on this machine. Production has no SIGNALS_DB binding until it is approved, so that choice fails until then.
Only the daily totals exist: no enquiry can be traced to a visit. "Came from" for a sent form is usually
this site, because nothing is stored on the device to remember how the visitor first arrived.
"""
import argparse
import datetime
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "call-agent"))
from digest import table  # noqa: E402  the same cell escaping as the calls digest


def command(sql, env, local):
    cmd = ["npx", "wrangler", "d1", "execute", "SIGNALS_DB", "--local" if local else "--remote", "--json", "--command", sql]
    if env == "preview":
        cmd += ["--env", "preview"]
    return cmd


def query_d1(sql, env, local):
    out = subprocess.run(command(sql, env, local), capture_output=True, text=True, cwd=ROOT, timeout=120)
    if out.returncode != 0:
        raise RuntimeError("wrangler failed: " + (out.stderr.strip() or out.stdout.strip())[:500])
    data = json.loads(out.stdout)
    return (data[0] if isinstance(data, list) else data).get("results", [])


def since_day(today, days):
    return (today - datetime.timedelta(days=days - 1)).isoformat()


def gather(q, since):
    def total(event):
        return f"SUM(CASE WHEN event='{event}' THEN n ELSE 0 END)"

    where = f"day >= '{since}'"
    return {
        "sent": q(f"SELECT page, product, SUM(n) AS n FROM signals WHERE {where} AND event='form_sent' GROUP BY page, product ORDER BY n DESC, page"),
        "products": q(f"SELECT product, {total('sample_open')} AS opens, {total('form_start')} AS starts, {total('form_sent')} AS sent FROM signals WHERE {where} AND event<>'page_view' GROUP BY product ORDER BY sent DESC, opens DESC, product"),
        "views": q(f"SELECT page, SUM(n) AS n FROM signals WHERE {where} AND event='page_view' GROUP BY page ORDER BY n DESC, page"),
        "sources": q(f"SELECT referrer_group, SUM(n) AS n FROM signals WHERE {where} AND event='page_view' GROUP BY referrer_group ORDER BY n DESC, referrer_group"),
    }


def render(d, since, today, env):
    part = lambda title, headers, keys, rows: f"## {title}\n\n" + table(headers, [[r[k] if r[k] != "" else "(none)" for k in keys] for r in rows])
    return "\n".join([
        f"# arithim.com counts, {since} to {today.isoformat()} (UTC, {env})\n",
        part("Enquiries sent, by path and product", ["Path", "Product", "Sent"], ["page", "product", "n"], d["sent"]),
        part("Samples opened and forms, by product", ["Product", "Sample opens", "Forms started", "Forms sent"], ["product", "opens", "starts", "sent"], d["products"]),
        part("Views by page", ["Page", "Views"], ["page", "n"], d["views"]),
        part("Views by the kind of site visitors came from", ["Came from", "Views"], ["referrer_group", "n"], d["sources"]),
    ])


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", choices=("preview", "production"), default="production")
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--local", action="store_true")
    a = ap.parse_args(argv)
    today = datetime.datetime.now(datetime.timezone.utc).date()
    since = since_day(today, max(a.days, 1))
    try:
        print(render(gather(lambda sql: query_d1(sql, a.env, a.local), since), since, today, a.env))
    except Exception as e:
        print("report failed: " + str(e), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
