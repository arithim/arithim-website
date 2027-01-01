# Landowner check: what the website says and what supports it

Branch `fix/landowner-presale-copy`. Checked on 1 January 2027 against the Site Finder code at ead3e0e (`fix/bess-cell-headroom`), with preview files in `landowner-preview-12`. Sample reports were read for the earlier rounds; the latest changes were checked against the code. Paths below are in `web/lib` of that repository unless they say otherwise. The website is only true once that code is deployed.

## Before this goes live

The preview files are version 3. Upload them with the new `landowner-preview-client.js`. An old client would leave out the schemes that have parts in more than one place.

One edge remains. For a very long letter or developer line, `orders/landowner.ts:129` `layOut` can replace the printed questions with one line asking the reader to ask us for them, and can cut the rent table to three rows. The page still says the report gives questions to ask.

The edge recorded earlier, where the free check could take the unit from the wrong file, was fixed in afa046c.

## Claims about the report

| Claim on the site | Support |
|---|---|
| A two page report | `orders/landowner.ts:129` `layOut`; the Site Finder's `pipeline/checks/pages.ts` |
| For solar, battery or wind, on the area at your postcode or grid reference | `journeys/artefact.ts:155` `checkedLine`: one map cell of about 0.7 square km |
| What is recorded on the land, such as designations and farmland grade | `journeys/check.ts:169`, "Recorded on or near this map cell" |
| A grid point, its straight-line distance from your point, the operator's figure where we hold one and show it; need not be the nearest | `journeys/check.ts:182`, `gridCard`; `headroomNote.ts:6` for the withheld Northern Powergrid figure |
| Who decides, where confirmed, and what the register shows about past decisions | `journeys/check.ts:343`, `planningCard` |
| Nearby schemes | `journeys/check.ts:397`, within 5 km |
| Solar and battery schemes listed under exactly the developer's name, which may be none; rooftop solar and wind farms not searched; Companies House if none | `journeys/operator.ts:44` and 73, `journeys/artefact.ts:241` |
| Pressure terms in the letter, if sent, such as a deadline | `journeys/letter.ts:66`, set phrases only |
| Questions for the developer, solicitor and adviser | `journeys/artefact.ts:200`; see the edge above |
| Published solar or battery rents with dates and sources, none for wind, after the site check | `orders/secondSheet.ts:69` to 74 |
| A dated note on the grid connection queue | `orders/secondSheet.ts:76`; dropped once the note is past its review date (`gridPauseApplies`) |
| We assume a size if none is given, and say so | `journeys/artefact.ts:250` |
| Sources and the days we read them; data can be older | `journeys/artefact.ts:174` and 85 |
| Information, not legal advice, a valuation or a connection offer | `journeys/questions.ts` disclaimers, printed as "Please read" |
| Wording on the Site Finder page, Products, home and Case Studies cards, `llms*.txt` and the call agent's pack | The same claims, shortened; all built from `content/products.json` and `tools/build_site_finder.py` |

The report can now name a nearer substation whose figure is too small for the project. The free check does not show it; the page says the grid point need not be the nearest one. It can also give figures the operator publishes for another record of the same site, or say that a group names the substation and no figure can be tied to it. The free check shows neither.

## Claims in the free check

| Claim | Support |
|---|---|
| Grid point voltage and its straight-line distance from the centre of the postcode, for a 30 MW solar farm | `preview/build.ts` `deriveCells`, solar run; `preview/landowner-preview-client.js:43` |
| The headroom unit: MW or MVA, and where the file gives none it is read as MW | `journeys/units.ts:12`, in the report's words |
| Headroom band, the lower of the two figures | `preview/build.ts:99` and the lines above it |
| No figure: none we can apply to this connection point, or Northern Powergrid's withheld figure, or not counted for this size | `journeys/check.ts:292` and the cases above it. The files hold one band for all three |
| Count of schemes applied for, consented or being built: solar and battery (rooftop solar left out), and wind farms of 1 MW or more once consented | `preview/build.ts:111` `liveSchemes`, from `schemes.ts:160` `placedApplications`; `journeys/check.ts:412` for the report's words |
| A scheme is left out once all of it is operating; wind applications and refusals and turbines under 1 MW are not counted | `journeys/schemes.ts:11`; `orders/dataset.ts:35`; `journeys/check.ts:395` |
| Land verdicts at 30 MW solar, 50 MW battery, 20 MW wind | `journeys/scale.ts` `DEFAULT_MW`; the agreement test found no land difference |
| A figure can be shared and may not allow for promised capacity | `journeys/check.ts` `gridCard`; `journeys/capacityBasis.ts` |
| Planning register date, 13 November 2026 | `preview/build.ts:206` `dataDate` |
| What the check leaves out | The report sections above that `landowner-check.js` does not show |

## Removed or changed

- "We hold no figure for this substation" in the free check is now "we hold no figure we can apply to this connection point", because the report may hold one for another record of the same site.
- "We could not match a published figure" in the free check is now "we hold no figure for this substation", as the report says. The grid card says "where we hold one".
- The developer search is now said to cover solar and battery schemes, and not rooftop solar or wind farms.
- The free check's count is no longer called "ground-mounted": it leaves out rooftop solar only.
- The free check prints the operator's unit, and gives the distance from the postcode in a straight line.
- No wording on the website said the report reads a company name from a letter, so none was removed for that.
- "Two pages on" on the product cards. "Two page report" stays in the page description, the line under the heading and the first question.
- "No generation headroom figure is published for this grid point", and the date printed after a headroom band, which could belong to the other of two files.
- "Live registered" schemes, which did not say that operating schemes are left out.
- "We hold no wind planning applications or refusals". The count includes consented wind farms.
- "The network operator's published figure for the nearest substation that publishes one may be zero."
- "Data as at". The date is the planning register's.
- "Solar or battery projects under their name" is now "under exactly their name".
- "What the network operator has published about spare capacity" now says where we can match a figure and show it.
- "The report says the open planning register lists no project under that name" now follows the report's words, including that the search is of solar and battery schemes.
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

Every step of `.github/workflows/deploy.yml` that tests or checks, plus `build_all.py --check`, passed locally (call-agent 166 and 30, live data 5, landowner 16 and 6, insights and keynotes 57). The two deploy jobs were not run.

Preview files in `landowner-preview-12` (version 3): 125 files, 4.8 MB, upload as a dry run only. Agreement: 1,000 of 1,000 points on these files. The licence test on the export passed, and so did the 12 real orders' land verdicts.

Page viewed at 1280 and 375 px with the new files, with free check results for a place in England, one in Scotland, one in Northern Powergrid's area, one with an MVA figure and one with no unit, using a faked postcode lookup. At 375 px the landowner and thank-you pages are 396 px wide because of the shared header's "Let's talk" button. `main` does the same.

Not checked: the deployed app, Stripe, R2, the live site, a screen reader, or a report for every sentence in the tables (the support for letters and developers rests on the samples that have them and on the code).
