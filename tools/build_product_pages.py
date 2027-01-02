#!/usr/bin/env python3
"""Build the product pages (product-<slug>.html) from content/products.json.

The only thing that belongs to a page is its text. Structure, styling and links to the stylesheet are
the same for every product and live here and in site.css. Each entry in content/products.json holds:

  slug, name, label            file name product-<slug>.html, the product name, the word after /arithim
  title, description           the <title> (phrased as a buyer's search) and the meta description
  eyebrow, h1, sub             the label above the headline, the headline, and the line under it
  status, status_note          Available or On request, and one line of context under the buttons
  cta                          the button label
  benefits_h, benefits         heading and [title, text] cards: why teams choose it
  gets_h, gets                 heading and [title, text] cards: what you receive. Leave both out when benefits already says it
  who_h, who                   heading and [title, text] cards: who it is for
  steps_h, steps               heading and [title, text] cards: how it works, in the buyer's terms
  know_h, know                 heading and short honest points
  faq                          [question, answer] pairs, also written as FAQPage data
  related                      slugs of related products
  service_type, audience_type  schema.org Service data
  audience, card_summary       the card on the products page and in the menu
  cta_h, cta_p                 the closing call to action
  order                        a product we sell: the page ends in a form at #enquire instead. fields is a list of
                               {name, label, optional?, rows?, options?} asked after name, work email and company (the names
                               must be ones functions/api/contact.js knows), note a line under them, quote true where the price
                               is on quote. The portfolio screen gives free_note and full_note for its two choices instead
  contours                     {title, desc}: the editorial contour map band under the hero (assets/solar-contours.js).
  nature                       {scene, title, desc}: the dotted nature scene drawn beside the hero text (assets/dotscene.js).
                               scene names one of the scenes in that file; title and desc are its text alternative
  globe                        optional {eyebrow, heading, text, alt}: adds the dotted-globe section under the hero (tools/globe.py)

A product we have not built yet has status "Not built yet" and renders with render_concept() instead: the question as the
h1, the answer under it, a sample of the output, the price and an enquiry form. It uses title, description, eyebrow, h1,
status, status_note, gets, steps, know, faq and related as above, plus
  answer                       the first 60 words of the page
  send_h, send                 optional heading and [title, text] cards: what the buyer sends
  sample                       {caption, columns, rows, note}: sample output, drawn as a table
  price                        the price line as a string (or {line, note}), printed as given. Leave it out where no price has been
                               published: the form then drops the price question (and NO_PRICE in functions/api/contact.js lists the product)
  form_question                the question above the form's text box
  sources                      [{claim, url, read_on}]: what was checked, and when
  personal                     true for a household product, which means the form asks for a name and email only
  family, wildcard             the group on the products page; wildcard is for internal use and is never printed
These pages carry no Offer and no availability in their structured data.

A larger product (a "full" page) adds any of these, and the page then reads in the order below. Every part is optional except where noted.
  usecases_h, usecases_lead, usecases
                               [who, title, text, anchor, link text] cards: the questions people arrive with, directly under the hero
  video, see                   video {mp4, webm, poster, title, desc} plays in a "see it work" split section; see is {eyebrow, heading, text}
  status_key_h, status_key     heading and [status, meaning] pairs that explain Early access, Soon, Planned and Later
  features_h, features_lead, features
                               large features, each {id, anim, title, status, status_note, text, points, link, anim_title, anim_desc};
                               anim names a scene in tools/feature_anim.py, played by assets/fanim.js
  tiers_h, tiers_lead, tiers, tiers_note
                               [name, status, text] cards for the modules or tiers
  details_h, details_lead, details
                               groups {name, items: [[name, status, how it works]]} for the smaller features
  connect_h, connect_lead, connect, connect_note
                               [group, status, text] cards for what the product connects to
  rollout_h, rollout_lead, rollout
                               [when, title, text] cards for the first days and weeks
  ai_h, ai_lead, ai, ai_note   [title, text] cards for where AI helps and who decides
  trust_h, trust_lead, trust   [title, text] cards for security, data and control
  evidence                     true on the portfolio screen and its sample: crops of real pages of the sample report sit under the hero
A sample page (what one of our reports shows) gives its own sections instead of the usual five, and may leave out the closing call to action:
  sections                     [{id, eyebrow, heading, lead?, cards?: [title, text], list?: [text]}]
  cta_href                     where the hero button goes, when it is not the order form
  figures                      a JSON file of numbers, relative to the repository root; {name} in any text of the entry is replaced by that number.
                               The sample page's file is written by the generator of the sample, so its counts cannot drift from the PDF
  faq_h                        heading of the questions, when "Questions about <name>" does not read well
Statuses are exactly Early access, Soon, Planned or Later. gets_h and gets are optional on a full page.

Run `python3 tools/build_product_pages.py`, then `python3 tools/build_insights.py` to stamp the shared
head, header and footer. `--check` fails if a page is stale.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import enquiry_form as ef
import globe
import picture

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "content" / "products.json"
SITE = "https://arithim.com"
e = html.escape
LINK = re.compile(r"\[([^\]]+)\]\(([^)\s]+)\)")


def r(text: str) -> str:
    """Escape text, turning [anchor](url) into a link. External links open normally and carry rel=noopener."""
    def a(m):
        href = m.group(2)
        rel = ' rel="noopener"' if href.startswith("http") else ""
        if href.startswith("assets/samples/"):
            rel = ' data-signal="sample_open" data-product="portfolio-screen"'
        return f'<a class="tsg-link" href="{href}"{rel}>{m.group(1)}</a>'
    return LINK.sub(a, e(text))


def plain(text: str) -> str:
    return LINK.sub(r"\1", text)
DOTSCENE_VERSION = "1"
FANIM_VERSION = "3"
HEROVIDEO_VERSION = "1"


def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False) + "</script>"


def cards(items, numbered=False):
    n = len(items)
    cols = "tsg-g2" if n % 2 == 0 and n <= 4 else "tsg-g3"
    body = ""
    for i, (t, b) in enumerate(items, 1):
        num = f'<span class="ah-step-n">{i:02d}</span>' if numbered else ""
        body += f'<div class="tsg-card">{num}<h3>{e(t)}</h3><p>{r(b)}</p></div>'
    return f'<div class="tsg-grid {cols}">{body}</div>'


def tag(status: str) -> str:
    return f'<span class="ah-tag ah-tag-{status.lower().replace(" ", "-")}">{e(status)}</span>'


def tag_cards(items, tag_first=True, label_idx=None):
    """Cards of [title, status, text]. Used for tiers, small features and connectors."""
    n = len(items)
    cols = "tsg-g2" if n % 2 == 0 and n <= 4 else "tsg-g3"
    body = "".join(f'<div class="tsg-card">{tag(st)}<h3>{e(t)}</h3><p>{r(b)}</p></div>' for t, st, b in items)
    return f'<div class="tsg-grid {cols}">{body}</div>'


def usecase_cards(items):
    body = "".join(f'<div class="tsg-card"><span class="ah-day">{e(w)}</span><h3>{e(t)}</h3><p>{e(b)}</p><p><a class="tsg-link" href="{e(h)}">{e(l)} →</a></p></div>' for w, t, b, h, l in items)
    return f'<div class="tsg-grid tsg-g3">{body}</div>'


def day_cards(items):
    body = "".join(f'<div class="tsg-card"><span class="ah-day">{e(w)}</span><h3>{e(t)}</h3><p>{r(b)}</p></div>' for w, t, b in items)
    return f'<div class="tsg-grid tsg-g2">{body}</div>'


def feature(f: dict, fanim) -> str:
    note = f'<p class="ah-note">{e(f["status_note"])}</p>' if f.get("status_note") else ""
    pts = "".join(f"<li>{r(x)}</li>" for x in f["points"])
    link = f'<p><a class="tsg-link" href="{e(f["link"]["href"])}">{e(f["link"]["text"])}</a></p>' if f.get("link") else ""
    return (f'<article class="ah-feature" id="f-{e(f["id"])}"><div class="ah-feature-copy">{tag(f["status"])}<h3>{e(f["title"])}</h3>{note}'
            f'<p>{r(f["text"])}</p><ul class="ah-points">{pts}</ul>{link}</div>'
            f'<figure class="ah-feature-fig">{fanim.render(f["anim"], f["anim_title"], f["anim_desc"])}</figure></article>')


def section(sid: str, eyebrow: str, heading: str, inner: str) -> str:
    return f"""  <section class="tsg-sec" id="{sid}" aria-labelledby="{sid}-h">
    <div class="tsg-wrap">
      <div class="tsg-eyebrow">{e(eyebrow)}</div>
      <h2 class="tsg-h2" id="{sid}-h">{e(heading)}</h2>
      {inner}
    </div>
  </section>"""


BTN = '<a href="{href}" class="ah-btn-ring"><span class="ah-ring-spin"></span><span class="ah-btn-face">{label}</span></a>'


REQUEST = (f"Sending this is a request. An agreement is made only when we confirm it by email (see our {ef.TERMS}). "
           "We ask for your invoice address and order number when we confirm. We invoice on or after delivery.")
REQUEST_QUOTE = (f"Sending this is a request. An agreement is made only when we confirm it by email (see our {ef.TERMS}). "
                 "We invoice on or after delivery.")
SAMPLE_PAGE = "product-portfolio-screen-sample.html"
SAMPLE_PDF = "assets/samples/portfolio-screen-sample.pdf?v=2"


def order_fields(fields: list[dict]) -> str:
    return "".join(ef.field(f"eq-{f['name']}", f["name"], f["label"], required=not f.get("optional"),
                            rows=f.get("rows", 0), options=f.get("options")) for f in fields)


def order_form(p: dict) -> str:
    """The order or quote form of a product we sell, from the product's "order" block in content/products.json."""
    o = p["order"]
    body = ef.who("eq") + order_fields(o["fields"]) + (ef.note(r(o["note"])) if o.get("note") else "")
    quote_only = bool(o.get("quote"))
    return ef.form("energy", p["slug"], body, "Ask for a quote" if quote_only else "Send order request",
                   terms=ef.note(REQUEST_QUOTE if quote_only else REQUEST))


def check_form(p: dict) -> str:
    """The portfolio screen's one form: three sites free (the default) or a full screen."""
    o = p["order"]
    body = f"""<fieldset class="ah-choices"><legend class="ah-3a5403">What do you want?</legend>
            <label class="ah-choice"><input type="radio" name="want" value="check" data-default/> Check three sites free</label>
            <label class="ah-choice"><input type="radio" name="want" value="full"/> Order a full screen</label></fieldset>
          {ef.note(r(o["free_note"]), "want=check")}
          {ef.note(f'<strong>{e(p["price"]["line"])}</strong>. ' + r(o["full_note"]), "want=full")}
          {ef.who("eq")}
          <div data-when="want=check">{ef.field("eq-sites", "sites", o["sites_label"], rows=5, help_text=o["sites_help"])}</div>
          <div data-when="want=full">{ef.field("eq-number", "number_of_sites", "Number of sites", auto="off")}</div>
          {ef.field("eq-deadline", "deadline", "Deadline", required=False)}"""
    terms = ef.note("The check is free and there is nothing to pay.", "want=check") + ef.note(REQUEST, "want=full")
    return ef.form("energy", p["slug"], body, "Send", terms=terms)


def enquire_section(p: dict) -> str:
    """The section that replaces the closing call to action on a page that takes orders or quotes."""
    two = p["slug"] == "portfolio-screen"
    samples = ""
    if two:
        open_ = f'data-signal="sample_open" data-product="{p["slug"]}"'
        samples = (f'<p class="tsg-lead">See what comes back first: <a class="tsg-link" href="{SAMPLE_PAGE}" {open_}>the sample report page</a> '
                   f'or <a class="tsg-link" href="{SAMPLE_PDF}" {open_}>the sample PDF</a>. The seller and sites in it are invented.</p>')
    inner = (f'<p class="tsg-lead">{r(p["cta_p"])}</p>' + samples
             + (f'<div id="check">{check_form(p)}</div>' if two else order_form(p)) + ef.below())
    eyebrow = "CHECK OR ORDER" if two else "ASK FOR A QUOTE" if p["order"].get("quote") else "ORDER"
    return section("enquire", eyebrow, p["cta_h"], inner)


CONFIRMED_NOTE = ("The confirmed lines in this sample come from our list of planning consent rules, and not from a record of the site. "
                  "The sites are invented, so no record of them exists.")
EVIDENCE_CAPTION = "Sample data. The seller and the sites are invented."


def evidence_section() -> str:
    """Three crops of real pages of the sample report, for entries with "evidence": true. The figures in the words are read from
    the pages themselves: if the sample PDF changes, cut new crops under a new number and change the words with them."""
    figs = (
        picture.figure("ps-verdicts", (1556, 556), (526, 410),
                       "Sample report summary: of the claims on 12 sites, 8 are confirmed, 5 contradicted, 78 not verifiable, 42 seller supplied and 28 outstanding.",
                       EVIDENCE_CAPTION, "What is confirmed and what is not?")
        + picture.figure("ps-line", (1556, 314), (504, 766),
                         "Sample report line for Wrenholt Solar Farm: the seller says the connection is 400 kV, the public record shows Hempton Grid at 33 and 132 kV, marked contradicted.",
                         EVIDENCE_CAPTION, "What does a contradicted claim look like?")
        + picture.figure("ps-sources", (1556, 484), (524, 396),
                         "Sample report sources appendix: SP Energy Networks and SSEN Distribution data read on 26 October 2026, UK Power Networks data read on 1 January 2027.",
                         EVIDENCE_CAPTION, "Where does the record come from?"))
    return section("report", "THE REPORT", "What does the report look like?", f'<p class="tsg-lead">{e(CONFIRMED_NOTE)}</p>' + figs)


NOT_BUILT = "Not built yet"
MONTHS = "January February March April May June July August September October November December".split()


def long_date(iso: str) -> str:
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", iso or "")
    return f"{int(m.group(3))} {MONTHS[int(m.group(2)) - 1]} {m.group(1)}" if m else (iso or "")


def price_text(p: dict) -> str:
    price = p.get("price") or ""
    return " ".join(x for x in (price.get("line"), price.get("note")) if x) if isinstance(price, dict) else price


def live_links(products: list[dict]) -> dict:
    """slug -> (name, url) for the pages an unbuilt product may point at. Another unbuilt one is always labelled as such."""
    links = {x["slug"]: (x["name"] + (", not built yet" if x["status"] == NOT_BUILT else ""), f"product-{x['slug']}.html") for x in products}
    links["site-finder"] = ("Site Finder", "product-site-finder.html")
    links["technical-sales-guide"] = ("Technical Sales Guide", "technical-sales-guide.html")
    links["find-me-a-job"] = ("Find Me A Job", "https://findmeajob.uk/")
    return links


def sample_table(sample: dict) -> str:
    cols = sample["columns"]
    head = "".join(f'<th scope="col">{e(c)}</th>' for c in cols)
    # data-label carries the column name to the stacked layout on a phone, where the header row is hidden
    body = "".join("<tr>" + "".join(f'<td data-label="{e(cols[i], quote=True)}">{r(str(v))}</td>' for i, v in enumerate(row)) + "</tr>" for row in sample["rows"])
    note = f'<p class="as-note">{r(sample["note"])}</p>' if sample.get("note") else ""
    return (f'<div class="as-panel ah-report"><table><caption><span class="ah-report-mark">Sample data</span>{e(sample["caption"])}</caption>'
            f'<thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>{note}</div>')


def concept_form(p: dict, status: str) -> str:
    choices = "".join(f'<label class="ah-choice"><input type="radio" name="price_view" value="{v}" required="required"/> {v.capitalize()}</label>'
                      for v in ("yes", "too high", "would pay more"))
    price_question = (f'<fieldset class="ah-choices"><legend class="ah-3a5403">Is the price about right?</legend><p class="ah-price"><strong>{e(price_text(p))}</strong></p>{choices}</fieldset>'
                      if price_text(p) else "")
    personal = p.get("personal")  # sold to a household: ask for a name and an email address only
    body = f"""<input type="hidden" name="question" value="{e(p['form_question'], quote=True)}"/>
          {ef.who("eq", company=not personal, email_label="Email" if personal else "Work email", company_label="Organisation")}
          {ef.field("eq-use", "use", p['form_question'], rows=4)}
          {price_question}
          {status}"""
    return ef.form("concept", p["slug"], body, p.get("cta") or "Ask for this product",
                   done=f"{p['name']} is not built yet. We build it for the first customers who ask.")


def render_concept(p: dict, products: list[dict]) -> str:
    """A product that does not exist yet, shown as it would look, ending in an enquiry form."""
    url = f"{SITE}/product-{p['slug']}.html"
    note = p["status_note"]
    desc = p["description"] if NOT_BUILT.lower() in p["description"].lower() else f"{NOT_BUILT}. {p['description']}"
    status = f'<p class="ah-status"><strong>{NOT_BUILT}.</strong> {r(re.sub(r"^not built yet[.,:]? *", "", note, flags=re.I))}</p>'
    # No Offer: nothing can be bought, and schema.org has no availability value that says so.
    service = {"@context": "https://schema.org", "@type": "Service", "name": p["name"], "serviceType": p["service_type"], "url": url, "description": desc,
               "provider": {"@type": "Organization", "name": "Arithim Ltd", "url": f"{SITE}/"}, "audience": {"@type": "Audience", "audienceType": p["audience_type"]}}
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": plain(a)}} for q, a in p["faq"]]}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Arithim", "item": f"{SITE}/"}, {"@type": "ListItem", "position": 2, "name": "Products", "item": f"{SITE}/products.html"},
        {"@type": "ListItem", "position": 3, "name": p["name"], "item": url}]}
    sample = p["sample"]
    data_note = f'<p class="as-note">{r(p["data_note"])}</p>' if p.get("data_note") else ""
    sections = [section("sample", "A SAMPLE OF THE OUTPUT", "What would the result look like?", sample_table(sample))]
    lead = lambda k: f'<p class="tsg-lead">{r(p[k])}</p>' if p.get(k) else ""
    if p.get("who"):
        sections.append(section("who", "WHO IT IS FOR", p.get("who_h", "Who is it for?"), cards(p["who"])))
    if p.get("send"):
        sections.append(section("send", "WHAT YOU SEND", p.get("send_h", "What do you send?"), cards(p["send"])))
    for key, eyebrow, heading, numbered in (("gets", "WHAT YOU GET", "What do you get?", False), ("steps", "HOW IT WORKS", "How would it work?", True)):
        if p.get(key):
            sections.append(section(key, eyebrow, p.get(f"{key}_h", heading), lead(f"{key}_lead") + cards(p[key], numbered=numbered) + (data_note if key == "steps" else "")))
    if p.get("know"):
        sections.append(section("limits", "LIMITS", p.get("know_h", "What will it not do?"), '<ul class="as-list">' + "".join(f"<li>{r(x)}</li>" for x in p["know"]) + "</ul>"))
    sections.append(section("enquire", "ASK FOR IT", p.get("cta_h") or f"Would you use {p['name']}?",
                            (f'<p class="tsg-lead">{r(p["cta_p"])}</p>' if p.get("cta_p") else "") + concept_form(p, status)
                            + ef.below()))
    faq_html = "".join(f'<details><summary>{e(q)}</summary><div class="ans"><p>{r(a)}</p></div></details>' for q, a in p["faq"])
    sections.append(section("faq", "QUESTIONS AND ANSWERS", f"Questions about {p['name']}", f'<div class="tsg-faq">{faq_html}</div>'))
    sources = "".join(f'<li>{r(x["claim"])} <a class="tsg-link" href="{e(x["url"], quote=True)}" rel="noopener">{e(re.sub(r"^https?://(www[.])?", "", x["url"]).split("/")[0])}</a>, read {e(long_date(x["read_on"]))}.</li>' for x in p.get("sources", []))
    links = live_links(products)
    related = " · ".join(f'<a class="tsg-link" href="{links[s][1]}">{e(links[s][0])}</a>' for s in p.get("related", []) if s in links)
    tail = (f'<ul class="as-list ah-sources">{sources}</ul>' if sources else "")
    if sources:
        sections.append(section("sources", "SOURCES", "What did we check, and when?", tail))
    if related:
        sections.append(section("related", "RELATED", "What else should you look at?", f'<p class="tsg-lead">{related}</p>'))
    label = p.get("label") or p["slug"]
    cta = p.get("cta") or "Ask for this product"
    price_line = f'<p class="ah-price"><strong>{e(price_text(p))}</strong></p>' if price_text(p) else ""
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(p['title'])}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Arithim">
<meta property="og:title" content="{e(p['title'])}">
<meta property="og:description" content="{e(desc)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{url}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/assets/og/site-1.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="{SITE}/assets/og/site-1.png">
{ld(service)}
{ld(faq_ld)}
{ld(crumbs)}
<!-- partial:head -->
<!-- /partial:head -->
</head>
<body>
<x-dc>

<div class="tsg ah-page ah-concept">
<a class="tsg-skip" href="#main">Skip to content</a>

<!-- partial:header {{"label": "/{label}", "active": "products.html"}} -->
<!-- /partial:header -->

<main id="main">
  <section data-hero class="ah-clip" aria-labelledby="pp-h1">
    <canvas class="ah-rb" data-ribbons="soft" aria-hidden="true"></canvas><div class="ah-rb-scrim ah-rb-l"></div>
    <div class="tsg-wrap ah-hero-in">
      <div class="ah-eyebrow-amber">{e(p['eyebrow'])}</div>
      <h1 id="pp-h1" class="tsg-hero-h ah-h1">{e(p['h1'])}</h1>
      <p class="as-def">{r(p['answer'])}</p>
      {status}
      <div class="ah-actions">{BTN.format(href="#enquire", label=e(cta) + " →")}{price_line}</div>
    </div>
  </section>

{chr(10).join(sections)}
</main>

<!-- partial:footer {{"back_href": "products.html#development", "back_text": "← ALL PRODUCTS"}} -->
<!-- /partial:footer -->

</div>
</x-dc>
<script type="text/x-dc" data-dc-script>
class Component extends DCLogic {{
  componentDidMount() {{
    import('./arithim-fx.js?v=5').then((m) => {{ this._stop = m.initFx(document); }}).catch((e) => console.error('fx load failed', e));
  }}
  componentWillUnmount() {{ if (this._stop) this._stop(); }}
  renderVals() {{ return {{}}; }}
}}
</script>
{ef.SCRIPT}
<a class="callus-link" href="/contact.html"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>Call us</a>
<script src="/assets/callus.js?v=4" defer></script>
</body>
</html>
"""


def render(p: dict, products: list[dict]) -> str:
    if p["status"] == NOT_BUILT:
        return render_concept(p, products)
    url = f"{SITE}/product-{p['slug']}.html"
    order = p.get("order")
    contact = "#enquire" if order else f"contact.html?product={p['slug']}"
    cta = p["cta"]
    hero_href = p.get("cta_href") or contact
    two = p["slug"] == "portfolio-screen"
    # the portfolio screen's main button is the solid amber one of the home page, not the outlined ring
    hero_btn = f'<a href="#check" class="pp-btn ev-main">{e(cta)}</a>' if two else BTN.format(href=hero_href, label=e(cta) + " →")
    if two:
        hero_btn += '<a class="tsg-link" href="product-portfolio-screen.html?want=full#check" data-pick="want=full">Order a full screen</a>'
    if hero_href.startswith("assets/samples/"):
        hero_btn = hero_btn.replace("<a ", '<a data-signal="sample_open" data-product="portfolio-screen" ', 1)
    service = {"@context": "https://schema.org", "@type": "Service", "name": p["name"], "serviceType": p["service_type"], "url": url, "description": p["description"],
               "provider": {"@type": "Organization", "name": "Arithim Ltd", "url": f"{SITE}/"}, "areaServed": {"@type": "Place" if p.get("area") == "Worldwide" else "Country", "name": p.get("area", "United Kingdom")},
               "audience": {"@type": "Audience", "audienceType": p["audience_type"]}}
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": plain(a)}} for q, a in p["faq"]]}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Arithim", "item": f"{SITE}/"}, {"@type": "ListItem", "position": 2, "name": "Products", "item": f"{SITE}/products.html"},
        {"@type": "ListItem", "position": 3, "name": p["name"], "item": url}]}
    price = p.get("price")
    price_html = f'<p class="ah-price"><strong>{e(price["line"])}</strong> <span>{e(price["note"])}</span></p>' if price else ""
    if price:
        service["offers"] = {"@type": "Offer", "priceCurrency": "GBP", "price": price["amount"], "description": price["line"] + ". " + price["note"], "url": url}
    n = p.get("nature")
    nature_html = (f'</div><figure class="ah-nature"><canvas class="ah-nature-cv" data-dotscene="{e(n["scene"])}" role="img" aria-label="{e(n["title"] + ". " + n["desc"], quote=True)}">{e(n["desc"])}</canvas>'
                   f'</figure>' if n else "")
    v = p.get("video")
    see_html = ""
    if v:
        see = p["see"]
        see_html = (f'''  <section class="tsg-sec" id="see" aria-labelledby="see-h">
    <div class="tsg-wrap">
      <div class="ah-split">
        <div>
          <div class="tsg-eyebrow">{e(see["eyebrow"])}</div>
          <h2 class="tsg-h2" id="see-h">{e(see["heading"])}</h2>
          <p class="tsg-lead">{e(see["text"])}</p>
        </div>
        <figure class="ah-video"><video class="ah-video-cv" muted loop playsinline autoplay preload="metadata" poster="{e(v["poster"])}" aria-label="{e(v["title"] + ". " + v["desc"], quote=True)}">
        <source src="{e(v["webm"])}" type="video/webm"><source src="{e(v["mp4"])}" type="video/mp4"></video><figcaption>{e(v["title"])}</figcaption></figure>
      </div>
    </div>
  </section>''')
    nature_js = (f'<script src="/assets/dotscene.js?v={DOTSCENE_VERSION}" defer></script>'
                 f'<script src="/assets/dotscene-{e(n["scene"])}.js?v={DOTSCENE_VERSION}" defer></script>') if n else ""
    c = p.get("contours")
    contours_html = (f'<section class="ah-contours" aria-label="{e(c["title"], quote=True)}"><div class="tsg-wrap"><figure class="ah-contours-fig"><div class="ah-contours-frame">'
                     f'<canvas class="ah-contours-cv" data-solar-contours role="img" aria-label="{e(c["title"] + ". " + c["desc"], quote=True)}">{e(c["desc"])}</canvas></div>'
                     f'</figure></div></section>'
                     f'<script src="/assets/solar-contours.js?v=2" defer></script>' if c else "")
    know = "".join(f"<li>{r(x)}</li>" for x in p["know"])
    related = " · ".join(f'<a class="tsg-link" href="product-{r["slug"]}.html">{e(r["name"])}</a>' for r in products if r["slug"] in p.get("related", []) and r["slug"] != p["slug"])
    faq_html = "".join(f'<details><summary>{e(q)}</summary><div class="ans"><p>{r(a)}</p></div></details>' for q, a in p["faq"])
    lead = lambda k: f'<p class="tsg-lead">{r(p[k])}</p>' if p.get(k) else ""
    note = lambda k: f'<p class="as-note">{r(p[k])}</p>' if p.get(k) else ""
    full = bool(p.get("features"))
    if p.get("sections"):
        sections = [section(s["id"], s["eyebrow"], s["heading"], (f'<p class="tsg-lead">{r(s["lead"])}</p>' if s.get("lead") else "")
                            + (cards(s["cards"]) if s.get("cards") else "")
                            + ('<ul class="as-list">' + "".join(f"<li>{r(x)}</li>" for x in s["list"]) + "</ul>" if s.get("list") else "")) for s in p["sections"]]
    elif full:
        import feature_anim
        parts = {
            "usecases": section("usecases", "WHERE TO START", p["usecases_h"], lead("usecases_lead") + usecase_cards(p["usecases"])),
            "see": see_html,
            "key": section("status", "WHERE EACH PART STANDS", p["status_key_h"], '<ul class="ah-key">' + "".join(f"<li>{tag(a)}<br>{e(b)}</li>" for a, b in p["status_key"]) + "</ul>"),
            "benefits": section("benefits", "WHY TEAMS CHOOSE IT", p["benefits_h"], cards(p["benefits"])),
            "steps": section("steps", "HOW IT WORKS", p["steps_h"], cards(p["steps"], numbered=True)),
            "features": section("features", "THE LARGE FEATURES", p["features_h"], lead("features_lead") + '<div class="ah-features">' + "".join(feature(f, feature_anim) for f in p["features"]) + "</div>"),
            "tiers": section("tiers", "MODULES", p["tiers_h"], lead("tiers_lead") + tag_cards(p["tiers"]) + note("tiers_note")),
            "details": section("details", "THE SMALLER FEATURES", p["details_h"], lead("details_lead") + "".join(f'<h3 class="ah-subhead">{e(g["name"])}</h3>' + tag_cards(g["items"]) for g in p["details"])),
            "connect": section("connect", "CONNECTIONS", p["connect_h"], lead("connect_lead") + tag_cards(p["connect"]) + note("connect_note")),
            "rollout": section("rollout", "THE FIRST 90 DAYS", p["rollout_h"], lead("rollout_lead") + day_cards(p["rollout"])),
            "ai": section("ai", "AI IN THE PRODUCT", p["ai_h"], lead("ai_lead") + cards(p["ai"]) + note("ai_note")),
            "trust": section("trust", "SECURITY AND CONTROL", p["trust_h"], lead("trust_lead") + cards(p["trust"])),
            "who": section("who", "WHO IT IS FOR", p["who_h"], cards(p["who"])),
            "know": section("know", "GOOD TO KNOW", p["know_h"], f'<ul class="as-list">{know}</ul>'),
        }
        order = ["usecases", "see", "key", "benefits", "steps", "features", "tiers", "details", "connect", "rollout", "ai", "trust", "who", "know"]
        sections = [parts[k] for k in order]
    else:
        sections = ([globe.render(p["globe"], "globe") + "\n"] if p.get("globe") else []) + [
            section("benefits", "WHY TEAMS CHOOSE IT" if p.get("gets") else "WHAT YOU RECEIVE", p["benefits_h"], cards(p["benefits"])),
            *([section("gets", "WHAT YOU GET", p["gets_h"], cards(p["gets"]))] if p.get("gets") else []),
            section("who", "WHO IT IS FOR", p["who_h"], cards(p["who"])),
            section("steps", "HOW IT WORKS", p["steps_h"], cards(p["steps"], numbered=True)),
            section("know", "GOOD TO KNOW", p["know_h"], f'<ul class="as-list">{know}</ul>'),
        ]
    if p.get("evidence"):
        sections.insert(0, evidence_section())
    og = f"{SITE}/assets/og/{'portfolio-screen' if p.get('evidence') else 'site'}-1.png"
    page_js = (f'<script src="/assets/fanim.js?v={FANIM_VERSION}" defer></script>' if full else "") + (f'<script src="/assets/herovideo.js?v={HEROVIDEO_VERSION}" defer></script>' if p.get("video") else "")
    closing = f"""  <section class="as-cta" id="contact" data-hero aria-labelledby="contact-h">
    <canvas class="ah-rb" data-ribbons="soft" aria-hidden="true"></canvas><div class="ah-rb-scrim ah-rb-c"></div>
    <div class="tsg-wrap ah-rel">
      <h2 id="contact-h">{e(p['cta_h'])}</h2>
      <p>{e(p['cta_p'])}</p>
      {BTN.format(href=contact, label=e(cta) + " →")}
      <p class="tsg-note ah-note-c">Prefer email? Write to <a class="tsg-link" href="mailto:hello@arithim.com">hello@arithim.com</a>.</p>
    </div>
  </section>
""" if p.get("cta_h") else ""
    if order:
        closing = enquire_section(p) + "\n"
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(p['title'])}</title>
<meta name="description" content="{e(p['description'])}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Arithim">
<meta property="og:title" content="{e(p['title'])}">
<meta property="og:description" content="{e(p['description'])}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{url}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="{og}">
{ld(service)}
{ld(faq_ld)}
{ld(crumbs)}
<!-- partial:head -->
<!-- /partial:head -->
</head>
<body>
<x-dc>

<div class="tsg ah-page">
<a class="tsg-skip" href="#main">Skip to content</a>

<!-- partial:header {{"label": "/{p['label']}", "active": "products.html"}} -->
<!-- /partial:header -->

<main id="main">
  <section data-hero class="ah-clip" aria-labelledby="pp-h1">
    <canvas class="ah-rb" data-ribbons="soft" aria-hidden="true"></canvas><div class="ah-rb-scrim ah-rb-l"></div>
    <div class="tsg-wrap ah-hero-in{' ah-has-art' if n else ''}">
      {'<div class="ah-hero-copy">' if n else ''}<div class="ah-eyebrow-amber">{e(p['eyebrow'])}</div>
      <h1 id="pp-h1" class="tsg-hero-h ah-h1">{e(p['h1'])}</h1>
      <p class="as-def">{e(p['sub'])}</p>
      <div class="ah-actions">{hero_btn}<span class="pp-st">{e(p['status'])}</span></div>
      <div class="ah-hero-foot">{price_html}<p class="as-note">{r(p['status_note'])}</p></div>{nature_html}
    </div>
  </section>{nature_js}{contours_html}{page_js}

{chr(10).join(sections)}

  <section class="tsg-sec" id="faq" aria-labelledby="faq-h">
    <div class="tsg-wrap">
      <div class="tsg-eyebrow">FREQUENTLY ASKED</div>
      <h2 class="tsg-h2" id="faq-h">{e(p.get('faq_h') or 'Questions about ' + p['name'])}</h2>
      <div class="tsg-faq">{faq_html}</div>
      <p class="as-note">{('Related: ' + related) if related else ''}</p>
    </div>
  </section>

{closing}</main>

<!-- partial:footer {{"back_href": "products.html", "back_text": "← ALL PRODUCTS"}} -->
<!-- /partial:footer -->

</div>
</x-dc>
<script type="text/x-dc" data-dc-script>
class Component extends DCLogic {{
  componentDidMount() {{
    import('./arithim-fx.js?v=5').then((m) => {{ this._stop = m.initFx(document); }}).catch((e) => console.error('fx load failed', e));
  }}
  componentWillUnmount() {{ if (this._stop) this._stop(); }}
  renderVals() {{ return {{}}; }}
}}
</script>
<a class="callus-link" href="/contact.html"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>Call us</a>
{ef.SCRIPT if order else ''}
<script src="/assets/callus.js?v=4" defer></script>
</body>
</html>
"""


def fill(value, figures: dict):
    """Replace {name} in every string of a product entry with its figure."""
    if isinstance(value, str):
        for k, v in figures.items():
            value = value.replace("{" + k + "}", f"{v:,}")
        return value
    if isinstance(value, list):
        return [fill(x, figures) for x in value]
    if isinstance(value, dict):
        return {k: fill(x, figures) for k, x in value.items()}
    return value


def main():
    products = json.loads(DATA.read_text(encoding="utf-8"))
    products = [fill(p, json.loads((ROOT / p["figures"]).read_text(encoding="utf-8"))) if p.get("figures") else p for p in products]
    sys.path.insert(0, str(ROOT / "tools"))
    import centralise_styles as cs
    registry = cs.load_registry()
    strip = lambda t: re.sub(r"<!-- partial:(\w+)[^>]*?-->.*?<!-- /partial:\1 -->", "", t, flags=re.S)
    stale = []
    for p in products:
        out = ROOT / f"product-{p['slug']}.html"
        page = cs.rewrite(render(p, products), registry)
        if out.exists() and strip(out.read_text(encoding="utf-8")) == strip(page):
            continue
        stale.append(out.name)
        if "--check" not in sys.argv:
            out.write_text(page, encoding="utf-8")
    if "--check" in sys.argv:
        print("ok: product pages are up to date" if not stale else "stale: " + ", ".join(stale))
        sys.exit(1 if stale else 0)
    print("wrote: " + ", ".join(stale) if stale else "nothing to change")


if __name__ == "__main__":
    main()
