# Landowner check test, website side

Branch `feat/landowner-check-preview`. As of 28 December 2026 it is pushed as PR 113, the 125 preview files are uploaded to the R2 bucket `arithim-live-data` under `public/` and served at `/live/data/lc_*.json` (all 125 checked byte for byte against the export), and the D1 database `arithim-landowner-counts` exists with its table. Nothing is merged or deployed to production, and nothing has been created in Stripe.

## What is built

- A postcode box, free check and pay button on `product-landowner-check.html` (`landowner-check.js`, `preview` block in `content/products.json`, `tools/build_product_pages.py`).
- `landowner-preview-client.js`, copied unchanged from `~/code/data-products/build-out/landowner-preview/`. If the Site Finder build changes it, copy it again.
- `landowner-check-thank-you.html`, noindex and left out of the sitemap and `llms*.txt`.
- Wording in the terms, privacy policy and legal notice.
- `functions/api/count.js` and `migrations-counts/0001_counts.sql`.
- `tools/landowner/serve.sh`, fixtures and tests. The tests are added to CI and to `build_all.py --check`.

## Tests run on 27 December 2026, all passing

```
python3 tools/build_all.py --check
node --test tools/landowner/test/*.test.mjs        # 13 tests
python3 -m unittest tools/landowner/test_landowner_page.py tools/test_build_insights.py tools/test_build_keynotes.py
node --test tools/live/test/*.test.mjs tools/call-agent/test/*.test.mjs
python3 -m unittest discover -s tools/call-agent -p 'test_*.py'
node tools/audit_cards.mjs
```

Local review: `tools/landowner/serve.sh 8765` (fixtures), or add `~/code/data-products/build-out/landowner-preview` as a second argument for the real files.

## Browser review

Result, outside Great Britain, postcode not found, lookup failed and the all "Not assessed" result were seen at 1280 px and 375 px wide. The pay link with a test Stripe address was checked at 375 px. No horizontal overflow. Tab from the postcode box reaches the check button. On localhost the count request returns 501 and the page carries on. The result is in a polite live region; it has not been tried with a screen reader.

At 375 px the shared header cuts off the edge of "Let's talk". It comes from the header partial, which this branch does not change.

## Before it goes live

1. Merging to `main` deploys to production. The preview files the free check reads are uploaded, and are as old as the export of 27 December 2026. Upload a new export with `web/scripts/publish_landowner_preview.py <folder> --upload` in the Site Finder repository.
2. Stripe Payment Link: £195, tax collection off, no VAT on the receipt, fields for postcode or grid reference, developer's name and technology, terms checkbox, and redirect after payment to `https://arithim.com/landowner-check-thank-you.html`. Turn on the email receipt, since the page asks buyers to reply to it.
3. Put the link in `content/products.json` at `preview.payment_link`, run `python3 tools/build_all.py`, and keep only the changes to the landowner page and `llms-full.txt`. `build_all` also rewrites unrelated parts of `site.css`, `sitemap.xml` and `tools/style_classes.json` (this already happens on `main`), so restore those with `git checkout`.
4. While the link is empty the button opens the order email, and the page's status note, steps and FAQ say email, not card (`preview.without_link`). The terms and privacy pages describe card orders either way.
5. The page sells a two page report with published solar or battery rents and a connection queue note. Check that the deployed app produces both, including battery rents, before taking money. The Site Finder page's card for the landowner check (`tools/build_site_finder.py`) still says "One page".
6. Cloudflare Web Analytics gives the visit count. I did not check that it is switched on for this site.

## Counting: what to run

The database `arithim-landowner-counts` and its table exist, and `wrangler.toml` binds it. After a production deploy, read the totals with

```
cd ~/code/arithim-website
npx wrangler d1 execute arithim-landowner-counts --remote --command "SELECT * FROM counts ORDER BY day, event"
```

The binding is for production only, so previews do not count. `check` means a result was shown. `pay_click` means the pay button was clicked, including when it opens the email.

## Legal wording added, for Tarun to read

Terms of sale, appended to "Who these terms apply to":

- The one exception is a Landowner check paid by card, covered under Landowner check paid by card.

Terms of sale, new section "Landowner check paid by card":

- You can order a Landowner check by paying by card on its page.
- A private landowner may order it as well as a business.
- Stripe takes the payment.
- The price is £195 and no VAT is added.
- We email the report by the end of the next working day.
- The report is information from public records.
- It is not legal, financial or valuation advice.
- If you ask within 14 days of paying, we refund the full price.
- If we cannot cover your location, we refund you without being asked.
- To ask for a refund, email hello@arithim.com.
- Where this section differs from the rest of these terms, this section applies to a Landowner check paid by card.

Terms page description now ends "to businesses, and the Landowner check paid by card."

Privacy policy, appended after "Reports are sold to businesses only.":

- The one exception is a Landowner check paid by card, covered in the next section.

Privacy policy, new section "Landowner check orders paid by card":

- When you order a Landowner check by card we collect your email address, the postcode or grid reference, the developer's name, the technology and, if you send it, the text of the developer's letter.
- We use them to make and send your report.
- Stripe takes the payment.
- We keep the details of a card order for 24 months.
- This replaces the six years given under How long we keep it, except for the payment records we need for accounting and tax.
- When you use the free check on the Landowner check page, your browser sends the postcode you type to postcodes.io to find its location.
- The free check asks for no account or email address, and we do not save the postcode.

Privacy policy, new paragraph at the end of "Who processes it for us":

- Stripe takes card payments for the Landowner check and receives your email address and payment details.

Legal notice, "Products and data":

- The one exception is a Landowner check paid by card, which our terms of sale cover.
- "Reports are for business use only" now begins "Apart from a Landowner check paid by card,".

Thank-you page: the report arrives by the end of the next working day, reply to the receipt with the letter, the two refund sentences above, and the email address.

The "last updated" date on all three legal pages is now 27 December 2026. Change it to the day they go live.

### Points I left alone because they need a decision

- The terms' licence ("use the report inside your business") and liability section ("You agree that these limits are reasonable") were written for business buyers and now also reach a private buyer. No solicitor has read any of this.
- "Ordering" still says an agreement is made when we confirm by email. The new section overrides it only "where this section differs".
- The privacy policy names Stripe under "Who processes it for us" but says nothing about its overseas transfers, and does not mention the daily event counts.
- The 24 month and six year periods should be checked with the accountant.

## Departures from the spec

- Headroom is given in the contract's MW bands, not as amber or red.
- Nearby schemes are "within 5 km", because the data counts a radius and not one grid point.
- The data credits sit under the pay button in a closed "Data sources and licences" disclosure. Sizes and date stay with the verdicts.
- Verdicts use the paid report's labels (Likely fine, Needs a closer look, Likely a problem), not the spec's examples.
- The bottom call to action on the page scrolls back to the postcode box instead of ordering.
- Privacy wording lists the technology, which the checkout collects.
- The order email now asks for the technology.

## Shortcuts

- The counting endpoint is guarded only by a same-origin check (comment in `functions/api/count.js`). Add rate limiting if the totals look wrong.
- The free check reads static files that are as old as their last export (the spec's shortcut).

## For the Site Finder build

The published `credits` include "None required. NASA POWER data are public domain; credit ... as courtesy", which reads as an internal note, one line that refers to "each row", a near-duplicate NESO line and "(c)" for the copyright sign. The page prints them as they come.
