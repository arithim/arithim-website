# Publishing arithim.com

The repository root is the site. There is no `dist/` folder and no JavaScript build: pages are plain static HTML served through `support.js`. The one generated part is the Insights section, which `tools/build_insights.py` builds from Markdown (stdlib Python 3.11+, no packages to install).

`site.css` is the site's one stylesheet: base reset, shared animations, article and contact-form styles, the mobile menu, the phone and tablet layout for the inline-styled pages, and the Technical Sales Guide page. Pages keep their inline styles, and elements that need to change at narrow widths carry an `r-*` class (listed at the top of `site.css`).

The head links (favicons, fonts, `support.js`, `site.css`), the header with its nav, and the page footer are partials in `tools/partials/`. `build_insights.py` stamps them into every page between `<!-- partial:name {params} -->` and `<!-- /partial:name -->` markers, and CI's `--check` fails if a page has drifted. To change the nav, edit `NAV_LINKS` in `build_insights.py`; to change the header or footer, edit the partial. Then run the build and commit the pages it rewrites. Do not edit inside the markers by hand. A new page copies the markers from an existing page and sets its own params (see `tools/partials/README.md`).

Production is the Cloudflare Pages project **`arithim`** (account id in the `CLOUDFLARE_ACCOUNT_ID` secret). The contact form is a Pages Function in `functions/api/contact.js`; it deploys with the site.

## How deploys happen

| Event | What runs | Result |
|-------|-----------|--------|
| Pull request opened or updated | `.github/workflows/deploy.yml`: unit tests, `build_insights.py --check`, then a preview deploy | Preview URL commented on the PR |
| Push to `main` (merge) | Same workflow, production job | arithim.com updated |
| By hand | `tools/deploy.sh [preview-name]` | Production (no argument) or a named preview |

Repository secrets required: `CLOUDFLARE_API_TOKEN` (Cloudflare API token with Pages: Edit) and `CLOUDFLARE_ACCOUNT_ID`.

What gets published: everything in the repo root except `content/`, `tools/`, `.github/`, `.wrangler/`, `.claude/`, `functions/` (compiled separately, see below), `DEPLOY.md` and other `*.md`. `tools/stage_site.sh` copies that set into a temporary directory and both the workflow and `deploy.sh` deploy from there.

`functions/` is not copied into the temporary directory on purpose. `wrangler pages deploy` reads `./functions` from the directory it is run in, so it must run from the repo root (the workflow and `deploy.sh` both do). Copying it would also make the function source downloadable.

## Publishing an article

1. Create `content/insights/<slug>.md`. Copy an existing file for the front matter fields. The file name must match `slug`.
   - Front matter is TOML between `+++` lines: `title`, `slug`, `date` (unquoted `2026-10-20`), `category`, `breadcrumb`, `description`, `lede`, `cta`. Optional: `updated`, `read_minutes` (otherwise 230 words per minute), `author`, `keywords`, `research = true`, `faq`, `sources`, `citation`, `mentions`, `about`, `card_label`, `summary`, `footnote`, `cta_url` and `cta_label` (the closing button, otherwise "Start a conversation" to the contact page), `answers = true` (lists the article under "Answers for buyers" at the top of `insights.html`).
   - The body is a small Markdown subset: `##` and `###` headings, paragraphs, `-` and `1.` lists, `> pull quote`, pipe tables, `**bold**`, `*italic*`, `[links](url)`, and a trailing `{.note}` to make a paragraph small print. Raw HTML is escaped.
2. Build: `python3 tools/build_insights.py`. This writes `insight-<slug>.html`, refreshes the lists in `insights.html` and `research.html` (between their marker comments) and regenerates `sitemap.xml`. Running it again changes nothing.
3. Run the tests: `python3 -m unittest tools/test_build_insights.py`.
4. Preview locally if you like: `python3 -m http.server 8000` and open `http://localhost:8000/insights.html`.
5. Commit the Markdown and the generated files together, push a branch and open a pull request. CI fails if the generated files are stale (`--check`).
6. Open the preview URL the workflow comments on the PR. Check the new page, `insights.html`, and (for research pieces) `research.html`.
7. Merge. The production job deploys to arithim.com.

Do not edit `insight-*.html` by hand. Edit the Markdown and rebuild. Do not edit between the `<!-- insights:start -->` and `<!-- research:start -->` markers, or inside any `<!-- partial:... -->` block, either.

## Adding or changing a page

A page is its text. Structure, styling, the header and footer, menus, the sitemap, `llms.txt` and structured data are written from that text and from `site.css`, so a new page never needs a hand edit to another page.

| You want to | Edit | Then |
|---|---|---|
| Add or change a product page | `content/products.json`, and `content/catalogue.json` to list it on the products page and in the menu | `python3 tools/build_all.py` |
| Add or change an article | a Markdown file in `content/insights/` | `python3 tools/build_all.py` |
| Change the privacy policy or the legal notice | `content/legal.json` | `python3 tools/build_all.py` |
| Change a dropdown menu | `content/navigation.json` (Services, Case Studies, About) or the catalogue (Products) | `python3 tools/build_all.py` |
| Add a top-level nav item | `NAV_LINKS` in `tools/build_insights.py`, plus its menu in `content/navigation.json` if it has one | `python3 tools/build_all.py` |
| Change the look | the tokens and classes in `site.css`, or a theme in `content/themes.json` | `python3 tools/build_all.py` |
| Edit a hand-built page (home, Technical Sales Guide, services, case studies, About, Contact) | its HTML, using the classes in `site.css`; no `style=""` attributes | `python3 tools/build_all.py` |

`build_all.py` rewrites the shared header and footer inside every page and the generated lists, so many files change in one commit. That is expected: commit all of them. `python3 tools/build_all.py --check` is what CI runs.

## Discovery files for search engines and AI tools

`python3 tools/build_discovery.py` writes `llms.txt` and `llms-full.txt` from the pages themselves, adds schema.org JSON-LD (between `<!-- discovery:ld:start -->` and `<!-- discovery:ld:end -->`) to hand-written pages that have none, adds a `<main id="main">` landmark and skip link where one is missing, and marks `404.html` noindex. Run it after adding or editing a page, then commit what it changes. CI runs `--check` and fails if anything is stale. Pages with their own JSON-LD (the products) and the insight articles are left alone: edit their source instead. `robots.txt` is hand-written: search crawlers and fetches a person asked for (and Google-Extended) are allowed, crawlers that collect training data are disallowed, and nobody needs `/api/`. `tools/test_published_files.py` asserts who is allowed, and also fails on a `{{` left in any page's raw HTML. Cloudflare's managed robots.txt section and bot blocks are dashboard settings that override or add to this file.

## Where the look lives

Colours, fonts and the pill radius are CSS variables (`--ah-*`) in the managed block at the top of `site.css`. Change a value there to restyle the site. Styles that repeat across pages are classes in the block at the end of `site.css`, named `ah-...`. A page that carries an inline `style=""` attribute fails CI, apart from runtime bindings such as `style="{{ ... }}"`, which the page script fills in. Fix it with `python3 tools/centralise_styles.py --write`, then `python3 tools/build_insights.py`. `node tools/style_diff.mjs --a <clean checkout> --b <your branch>` compares the computed style of every element at two widths.

## Visit counts

`/signal.js` (loaded by the head partial) sends page views, sample opens, form starts and sent forms to `functions/api/signal.js`, which adds to daily totals in a D1 database bound as `SIGNALS_DB`. Only the preview environment has the binding. Production replies 204 and counts nothing until it has a database of its own. The schema is in `migrations-signals/`. After adding or removing a page run `python3 tools/signals/build_lists.py` (`build_all.py` does this), and read the counts with `python3 tools/signals/report.py --env preview --days 7`. Tests: `node --test tools/signals/test/*.test.mjs`.

## Live energy data

`/live/data/<name>.json` is served by `functions/live/data/[name].js` from the R2 bucket `arithim-live-data` (binding `LIVE_DATA` in `wrangler.toml`). Only files under the bucket's `public/` prefix whose names are lower-case letters, digits and underscores ending in `.json` are reachable; anything else is a 404. Responses are cached for five minutes in the browser, and the edge serves a stale copy for up to an hour while it refetches.

The files are written outside this repository, by `publish_public.py` and `publish_r2.py` in `~/code/global-solar-live/solar-dashboard`, which run after each hourly refresh. `publish_public.py` keeps only sources whose licence allows display on this site (see `LICENCES.md` there). `publish_r2.py` reads a Cloudflare token from `~/.config/arithim/cloudflare-r2.env`.

The bucket must exist before a deploy that includes the binding, or the deploy fails. Tests: `node --test tools/live/test/*.test.mjs`.

The pages are generated by `python3 tools/build_live.py` from the dashboard pages in `~/code/global-solar-live/solar-dashboard/page` (the words around them are in `tools/live_content.py`), then `python3 tools/build_insights.py` stamps the partials and the sitemap. Commit what they write. The structure is a drill-down: `live.html` is the landing (a renewables band and cards for solar, wind and batteries), `live-solar.html`, `live-wind.html`, `live-batteries.html` and `live-renewables.html` are short overviews, and each dashboard tab is its own page named `live-<tech>-<region>.html` (for example `live-solar-uk.html`, `live-wind-europe.html`). Solar's internal coverage tab and the private source notes (`data-private`) are never published. Adding a tab to a dashboard means adding a region to `tools/live_content.py`; the build stops if a tab has no entry.

The pages load `assets/live/d3.v7.9.0.min.js` (ISC licence alongside), `assets/live/live-dash.js` and the generated `assets/live/gsl.js` plus one bundle per dashboard (`solar.js`, `wind.js`, `battery.js`, `renewables.js`). Their styles are the "live energy dashboards" section of `site.css`: the dashboards' own rules sit between the `live:gsl` markers and are rewritten by the build, and the page layout rules below them are hand-written, scoped to `.live-wrap` and `body.live-page`. `centralise_styles.py` treats `live*.html` as generated pages. `live-dash.js` stands in for the dashboard artifact's data layer, hides any card whose data is not licensed for this site, hides region links whose datasets are not published, and shows tables ten rows at a time with a "Show all" button, so nothing on these pages scrolls inside itself. Unlike other pages, the dashboard sits after `<x-dc>` rather than inside it, because `support.js` re-renders everything inside `<x-dc>` with React and would drop the listeners and styles the dashboard scripts set up.

### The dated sentence on the Great Britain pages

`<p data-live-figure="gb-batteries|gb-solar|gb-wind">` holds one complete, dated sentence. `functions/_lib/live-figure.js` rewrites it from the same R2 files the dashboards read, for `/`, `/live-batteries-gb`, `/live-solar-uk` and `/live-wind-gb` only (the four small files beside `functions/_lib`), with the reading cached for five minutes. If anything fails, the page is served with the sentence `build_live.py` baked in at build time, which carries its own date. The `_headers` rules still apply because the page comes from `env.ASSETS`.

## First-time setup (already done for arithim)

```bash
npm install -g wrangler
wrangler login
wrangler pages project create arithim --production-branch=main
```

Custom domains (`arithim.com`, `www.arithim.com`) are attached to the project in the Cloudflare dashboard (Workers & Pages, arithim, Custom domains). If the zone is on Cloudflare, DNS is wired automatically. Function secrets (Resend key, Turnstile secret) are set under Settings, Variables and Secrets on the Pages project, not in this repo.

## Deploying by hand

```bash
tools/deploy.sh               # production
tools/deploy.sh my-preview    # preview at my-preview.arithim.pages.dev
```

It runs the staleness check, stages the publishable files, and calls `npx wrangler pages deploy` with `--project-name=arithim`. Authenticate with `wrangler login` or by exporting `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The branch is always passed explicitly so a deploy from a feature branch is never mistaken for production.

## After going live

Google retired the sitemap ping endpoint in 2023, so there is no URL to ping. Use these instead, once per new article or after a big change:

1. **Google Search Console**: confirm the `sitemap.xml` submission is still "Success", then use URL Inspection on the new article and click Request Indexing.
2. **Bing Webmaster Tools**: same checks (sitemap status, URL Inspection). Bing also feeds several AI search products.
3. **Cloudflare Crawler Hints** (IndexNow): in the Cloudflare dashboard go to Caching, Configuration and turn on Crawler Hints. Cloudflare then notifies Bing, Yandex and other IndexNow participants when content changes, with no per-article step.

Also check `https://arithim.com/sitemap.xml`, `https://arithim.com/robots.txt`, and paste the article URL into a social preview debugger to confirm the Open Graph card renders. Test the JSON-LD with Google's Rich Results Test (FAQ and breadcrumb markup) or the Schema Markup Validator.

## What is in the repo

- `*.html`: the pages. `index.html`, services (6 detail pages), research, insights, case studies (5), about, contact, privacy. `insight-*.html` are generated.
- `content/insights/*.md`: article sources.
- `tools/`: `build_insights.py` (build and `--check`), `templates/insight.html`, `test_build_insights.py`, `stage_site.sh`, `deploy.sh`.
- `functions/api/contact.js`: contact form handler (Pages Function).
- `support.js`, `arithim-fx.js`: page runtime and scroll/hover effects.
- `assets/`: favicons, Apple touch icon, `og-image.png`, `founder.jpg`.
- `sitemap.xml` (generated), `robots.txt`, `_headers` (caching and security headers), `CNAME` (leftover from GitHub Pages; Cloudflare ignores it).
