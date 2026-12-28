# Landowner check page: copy brought into line with the report

Branch `fix/landowner-presale-copy`, from `feat/landowner-check-preview` at fa0583d (pull request 113). Committed locally. Nothing is pushed, deployed or sent.

The report facts come from the sample PDFs in `~/code/next-things/evidence/landowner-samples-after-fix-2/` and the report code on the Site Finder branch in `~/code/solar-siting-wt-landowner-fix` (26ab16f). The page is only true once that code is deployed.

## Commits

| Commit | What |
|---|---|
| 3c3ffa2 | Page copy in `content/products.json` |
| ce7c5b2 | Free check result in `landowner-check.js` |
| 6413f67 | Landowner card on the Site Finder page |
| c4a085e | Order email address |

## Page copy

Sample lines are from `solar.pdf` unless named.

| Where | Old | New | Support |
|---|---|---|---|
| Meta description | One page on your land, the grid, the developer and the letter, and a second with published solar or battery rents and the connection queue. | Two pages on the area at your postcode, the grid, planning and the developer's name, with published solar or battery rents and the connection queue. | 2 pages; "one map cell of about 0.7 square km" |
| Top paragraph | One page on your land for solar, battery or wind: the nearest grid point and how crowded it is, who the developer is and what else they hold nearby, the likely consent route, and any pressure terms in the letter. A second page gives published solar or battery rents and a note on the grid connection queue. | A two page report for solar, battery or wind on the area at your postcode. It shows what is recorded on the land, a grid point, planning, nearby schemes and what the open planning register lists under the developer's name. It gives questions to ask, a note on the grid connection queue and, for solar or battery, published rents. | "Grid point: Melton Mowbray Substation"; "It need not be the nearest one"; `wind.pdf` "We list no published rents for wind farms" |
| Know what you have | A plain view of what your land looks like for solar, battery storage or wind. | A first view of the area at your postcode for solar, battery storage or wind. | "They are not of your field" |
| Know who is asking | Who the developer is and what else they hold nearby. | What the open planning register lists under the developer's name, which may be nothing. | "the open planning register lists no solar or battery project under that name" |
| Spot pressure | Terms in the letter that push you to sign quickly are flagged. | If you send the letter, we look in it for terms that push you, such as a deadline. | `journeys/letter.ts` (no sample has a letter) |
| Questions for your adviser | Specific points to take to a solicitor or land agent. | Questions to ask before you sign, to take to a solicitor or land agent. | "Take this to your adviser" |
| The land | What it looks like for solar, battery or wind. | What is recorded on or near one map cell at your postcode, such as designations and farmland grade. | "Recorded on or near this map cell: best and most versatile farmland: grade 3a 96%" |
| The grid | The nearest grid point and how crowded it is. | A grid point, its distance and what the network operator has published about spare capacity. It need not be the nearest one. | "has not published a usable headroom figure here"; "It need not be the nearest one" |
| The developer | Who they are and what else they hold nearby. | Whether the open planning register lists solar or battery projects under their name. | as "Know who is asking"; `journeys/operator.ts` |
| The route to consent | The likely route, and what it means for timing. | Who decides the application, where we have confirmed it, and what the planning register shows about past decisions. | "A council route, read from the primary text. Of 4 ground solar schemes..." |
| The letter | Any pressure terms, in plain words. | If you send it, the pressure terms we find in it, in plain words. | `journeys/artefact.ts` "Terms in the letter to raise with your adviser" |
| Next steps | Questions to ask an adviser before you reply. | Questions to put to the developer and your solicitor before you sign. | "Questions to ask the developer"; "Your solicitor, before you sign" |
| Farm and estate managers | Comparing an offer with what the land could support. | Looking into a developer's approach before replying. | The report takes no offer |
| Good to know | Grid and planning information comes from published sources, and the report says where each point comes from. | The report lists its sources and the days we read them. The data itself can be older. | "Days we read the data, which can itself be older"; "Sources and licences" |
| Good to know | (new) | The land, planning and title checks are of one map cell of about 0.7 square km at your postcode or grid reference. They are not of your field. | the same sentence in the report |
| Good to know | (new) | If you give no project size, we assume one and the report says so. | "30 MW solar farm, the size we assumed" |
| Good to know | It leaves out who the developer is and the reasons behind each verdict. | It leaves out the search for the developer's name and the reasons behind each verdict. | as "Know who is asking" |
| Good to know | ...sending it lets us flag the terms in it. | ...sending it lets us look for pressure terms in it. | `journeys/letter.ts` matches set phrases only |
| What is a landowner check? | The first page covers your land, the nearest grid point, the developer who approached you and any pressure terms in their letter... | A two page report on the area at your postcode. It covers the land, a grid point, planning, nearby schemes and the developer's name on the open planning register, with questions to ask. It has a dated note on the grid connection queue and published solar or battery rents with their dates and sources. A wind report has no rents. | both pages; no page is named for the questions, because a long report moves them to page two |
| What does the free check show? | The nearest grid point, ... live registered solar and battery schemes nearby ... | For the area at your postcode: a grid point, ... live registered solar, battery and wind schemes nearby ... | `preview/build.ts` `liveSchemes` counts all three |
| Company I cannot find | We say what we could and could not find about them. We do not guess. | The report says the open planning register lists no project under that name, and asks you to search Companies House. We do not guess. | "Search Companies House for the company number" |
| Card on Products, home and Case Studies menus | One page on your land, and a second with published rents and the connection queue. | Two pages on the area at your postcode, the grid and the connection queue. | 2 pages |

## Free check result

| Old | New |
|---|---|
| What does the free check say about this land? | What does the free check say about this area? |
| Nearest grid point | Grid point checked |
| from the nearest grid point (no voltage known) | from a grid point |
| solar or battery schemes | solar, battery or wind schemes |
| (new) | This result is for one map cell of about 0.7 square km at the centre of your postcode. It is not for your field. |
| (added to the grid point note) | It is not a connection offer and need not be the nearest one. |
| (new) | A battery needs import headroom, which this check does not show. The network operator's published figure for the nearest substation that publishes one may be zero. |
| (new) | We hold no wind planning applications or refusals, so ask the council. |
| leaves out who the developer is | leaves out the search for the developer's name |

The script's version went from 1 to 2 so browsers fetch the new copy.

The free check's wind count is only right with preview files exported from the corrected Site Finder code, which loads wind farms. The files must be exported again before upload anyway.

## Other changes

- Site Finder page card: "One page on your land, the grid and the developer." is now "Two pages on the area at your postcode, the grid and the developer."
- The landowner check order email goes to hello@arithim.com. `ORDER_EMAIL` still serves the other products, which were out of scope. The landowner order has its own `email` in `content/products.json`.

`sitemap.xml` is not committed: the builder rewrites the date of every page.

## For the owner to decide

The page is unchanged on both.

### 1. Delivery time

The page and terms say the end of the next working day. The app says 3 days, so its order screen shows a later due date.

Option A, keep next working day. No website change. In the Site Finder repository:
- `web/lib/orders/catalogue.ts:20`, `days: 3` becomes `days: 1` for `landowner_check`.
- `docs/PRODUCTS.md:11`, "3 working days" becomes "next working day".

Option B, three working days. "by the end of the next working day" becomes "within three working days" at:
- `content/products.json` lines 280, 305, 341, 344 ("Delivered by..."), 382 and 386.
- `content/legal.json` line 240 (terms) and line 337 (thank-you page).
- `tools/landowner/test_landowner_page.py` lines 27 and 62.

### 2. Order route while there is no Stripe link

The page offers email orders to landowners. The terms (`content/legal.json:233`) let a consumer order only by card.

Option A, card only. Create the Stripe Payment Link and put it at `content/products.json:364`, `"payment_link": ""`. Rebuild. The email wording goes by itself. Keep the page unpublished until then. No legal change.

Option B, let consumers order by email. A solicitor should write this. The lines that would change:
- `content/legal.json:233`, "The one exception is a Landowner check paid by card" drops "paid by card".
- Lines 238 to 243, the section "Landowner check paid by card" also covers email orders, including how a consumer pays.
- Lines 56 to 58 (privacy, card orders) and 51.
- Lines 161 and 163 (legal notice) and 226 (terms description).

## Tests

The CI steps from `.github/workflows/deploy.yml`, apart from the call-agent knowledge pack build, plus `build_all.py --check`.

| Step | Before | After |
|---|---|---|
| Call-agent, Node | 166 passed | 166 passed |
| Call-agent, Python | 30 passed | 30 passed |
| Live data | 5 passed | 5 passed |
| Landowner, Node | 14 passed | 14 passed |
| Landowner page, Python | 6 passed | 6 passed |
| Insights and keynotes | 57 passed | 57 passed |
| Staleness checks, style lint, card audit, `build_all.py --check` | all passed | all passed |

Tests changed because they asserted the old words or address: `page.test.mjs` and `test_landowner_page.py`.

## Rendered

`tools/landowner/serve.sh` on port 8765 with the preview files in `~/code/data-products/build-out/landowner-preview`, in headless Chromium. The postcode lookup was faked, so the figures in the result are not for LE14 2QS. Screenshots at 1280 and 375 px are in `~/code/next-things/evidence/landowner-page-after-copy-fix/`. At 375 px the page is 396 px wide because the shared header's "Let's talk" button sticks out, as `HANDOFF.md` already records. Nothing in the changed text overflows.

## Not checked

- No sample has a letter, a developer found on the register, or a place in Scotland or Wales. Those claims rest on the report code.
- The deployed app, Stripe, R2 and the live site.
- The farm gate illustration's description still says a tick appears "for each question answered". It describes the drawing and was left.
