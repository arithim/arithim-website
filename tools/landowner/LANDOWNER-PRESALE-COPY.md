# Landowner check: what the website says and what supports it

Branch `fix/landowner-presale-copy`. Checked on 1 January 2027 against the Site Finder branch `int/landowner-on-evidence` at cf16915, bundle 2027-01-01-41d2b186, and its sample reports. Paths below are in `web/lib` of that repository unless they say otherwise. The website is only true once that code is deployed.

## Before this goes live

1. The preview export fails its agreement test on 5 of 1,000 points. The free check counts one scheme fewer than the report does. `preview/build.ts` `liveSchemes` groups rows into applications across the whole country and takes the first row's position and the leading status. `journeys/schemes.ts` `schemesFrom` takes the rows within 5 km first. Where one application has a solar or wind part and a battery part in different places or at different stages, the two disagree. Fix that in the Site Finder and export again before any upload.
2. One sample with a developer's letter runs to three pages (`first50/41_dev_known`). The website no longer says "two pages". The Site Finder's own catalogue still says "PDF (two pages)".
3. The developer line says "ground-mounted solar and battery schemes", and its count (`journeys/operator.ts`) does not leave out wind farms.

## Claims about the report

| Claim on the site | Support |
|---|---|
| For solar, battery or wind, on the area at your postcode or grid reference | `journeys/artefact.ts:147` `checkedLine`: one map cell of about 0.7 square km |
| What is recorded on the land, such as designations and farmland grade | `journeys/check.ts:130`, "Recorded on or near this map cell" |
| A grid point, its distance, the operator's figure where we can match one and show it; need not be the nearest | `journeys/check.ts:143` to 245; `headroomNote.ts:6` for the withheld Northern Powergrid figure |
| Who decides, where confirmed, and what the register shows about past decisions | `journeys/check.ts:247`, `planningCard` |
| Nearby schemes | `journeys/check.ts:293`, within 5 km |
| Schemes listed under exactly the developer's name, which may be none; Companies House if none | `journeys/operator.ts:35`, `journeys/artefact.ts:209` to 211 |
| Pressure terms in the letter, if sent, such as a deadline | `journeys/letter.ts:60`, set phrases only |
| Questions for the developer, solicitor and adviser | `journeys/artefact.ts:182` and 183 |
| Published solar or battery rents with dates and sources, none for wind, after the site check | `orders/secondSheet.ts:70` to 75 |
| A dated note on the grid connection queue | `orders/secondSheet.ts:77`; dropped once the note is past its review date (`gridPauseApplies`) |
| We assume a size if none is given, and say so | `journeys/artefact.ts:223` |
| Sources and the days we read them; data can be older | `journeys/artefact.ts:171` and 85 |
| Information, not legal advice, a valuation or a connection offer | `journeys/questions.ts` disclaimers, printed as "Please read" |
| Wording on the Site Finder page, Products, home and Case Studies cards, `llms*.txt` and the call agent's pack | The same claims, shortened; all built from `content/products.json` and `tools/build_site_finder.py` |

## Claims in the free check

| Claim | Support |
|---|---|
| Grid point distance and voltage, for a 30 MW solar farm | `preview/build.ts` `deriveCells`, solar run |
| Headroom band, the lower of the two figures | `preview/build.ts:79` |
| No figure: not matched, or Northern Powergrid's withheld figure, or not counted for this size | `journeys/check.ts:231` and the two sentences above it. The files hold one band for all three |
| Count of ground-mounted solar, battery and wind schemes applied for, consented or being built | `journeys/schemes.ts:11` `LIVE`; see item 1 above |
| Operating schemes, wind applications and refusals and turbines under 1 MW are not counted | `journeys/schemes.ts:11`; `orders/dataset.ts:35`; `journeys/check.ts:291` |
| Land verdicts at 30 MW solar, 50 MW battery, 20 MW wind | `journeys/scale.ts` `DEFAULT_MW`; the agreement test found no land difference |
| A figure can be shared and may not allow for promised capacity | `journeys/check.ts` `gridCard`; `journeys/capacityBasis.ts` |
| Planning register date, 13 November 2026 | `preview/build.ts:178` `dataDate` |
| What the check leaves out | The report sections above that `landowner-check.js` does not show |

## Removed or changed

- "Two page report" and "Two pages on" everywhere.
- "No generation headroom figure is published for this grid point", and the date printed after a headroom band, which could belong to the other of two files.
- "Live registered" schemes, which did not say that operating schemes are left out.
- "We hold no wind planning applications or refusals". The count includes consented wind farms.
- "The network operator's published figure for the nearest substation that publishes one may be zero."
- "Data as at". The date is the planning register's.
- "Solar or battery projects under their name" is now "under exactly their name".
- "What the network operator has published about spare capacity" now says where we can match a figure and show it.
- "The report says the open planning register lists no project under that name" now follows the report's words.
- "Flag the terms" on the thank-you page is now "look for pressure terms".
- "One for each question answered" in the picture's description.
- "The sources" in the list of what the free check leaves out, since it does show the data credits.

## For the owner to decide

### 1. Delivery time

The page and terms say the end of the next working day. The app's order screen says 3 days (`orders/catalogue.ts:20`).

To keep next working day, change `days: 3` to `days: 1` there and "3 working days" in the Site Finder's `docs/PRODUCTS.md`.

To move to three working days, change "by the end of the next working day" at `content/products.json` lines 280, 305, 341, 344, 382 and 386, `content/legal.json` lines 240 and 337, and `tools/landowner/test_landowner_page.py` lines 27 and 62.

### 2. Order route while there is no Stripe link

The page offers email orders to landowners. The terms let a consumer order only by card. Either create the Stripe Payment Link, put it at `content/products.json:364` and rebuild, or have a solicitor extend the terms, privacy policy and legal notice to email orders.

## Checks

Every step of `.github/workflows/deploy.yml` that tests or checks, plus `build_all.py --check`, passed locally (call-agent 166 and 30, live data 5, landowner 14 and 6, insights and keynotes 57). The two deploy jobs were not run.

Preview export: 125 files, 8.0 MB, dry run only. Agreement: 995 of 1,000 points agree; the 5 differences are all the scheme count. The licence test on the export passed, and so did the 12 real orders' land verdicts.

Page and free check viewed at 1280 and 375 px with the new files and a faked postcode lookup. At 375 px the landowner and thank-you pages are 396 px wide because of the shared header's "Let's talk" button. `main` does the same.

Not checked: the deployed app, Stripe, R2, the live site, a screen reader, or a report for every sentence in the tables (the support for letters and developers rests on the samples that have them and on the code).
