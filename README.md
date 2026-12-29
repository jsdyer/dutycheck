# Duty Check

[Look up Canadian tariff items and statistical suffixes](https://coolcode.ca/dutycheck/). Search a code with or without dots, a product description, or words from its classification path. Narrow by chapter or row type and highlight a tariff treatment.

<!-- coolcode:guide -->
Try the six-digit code 040610. Choose the Canadian tariff item first, then follow the trade link to compare origins. A country from Import Trail never selects a tariff treatment.
Try computer, laptop, phone or bike without knowing a code. Search guides suggest branches of the English CBSA Customs Tariff. Check the full wording and expand a selected chapter title below the filters. Trace a ten-digit statistical code to its exact eight-digit parent and compare the published MFN, General Tariff and preferential columns. A blank treatment cell remains unspecified. Check classification, qualifying origin and the effective edition before relying on a rate.
In the customs bill worksheet, a fictional $60 collection includes $8 duty, $24 tax and $22 brokerage. The $32 duty and tax estimate matches, yet $6 is still unexplained. Try $28 brokerage, then switch the estimate to total due. Postal mail and traveller receipts use separate lines.
<!-- /coolcode:guide -->

## What the lookup covers

The named T2026-3 edition is effective December 1, 2026. CBSA publishes the English [Excel workbook and edition index](https://www.cbsa-asfc.gc.ca/trade-commerce/tariff-tarif/2026/menu-eng.html), [official chapters](https://www.cbsa-asfc.gc.ca/trade-commerce/tariff-tarif/2026/html/tblmod-3-eng.html) and [country/treatment list](https://www.cbsa-asfc.gc.ca/trade-commerce/tariff-tarif/2026/html/countries-pays-3-eng.html). The lookup preserves all coded workbook rows, including shorthand headings, intermediate groupings and statistical suffixes. Chapter 77 has no coded records. English description segments are retained together, including longer continuation text.

Eight-digit items carry substantive rate columns. Ten-digit statistical suffixes and nine-digit statistical groupings look up the exact first eight digits, preserving leading zeroes. Shorter headings are navigational and have no rate schedule. Blank treatment fields remain “No rate listed”. The full text of specific, compound and quota-conditioned rates is preserved. The chapter’s published notes and wording remain authoritative. A rate search cannot establish classification, qualifying origin, eligibility or total taxes and fees. [CBSA origin guidance](https://www.cbsa-asfc.gc.ca/import/origin-origine-eng.html).

[Worked footwear classification](https://coolcode.ca/dutycheck/footwear-6401101100/) · [Fresh cheese and quota-conditioned rates](https://coolcode.ca/dutycheck/tariff-treatments/). Both pages contain usable examples without JavaScript. The lookup reads static files on demand. Typed searches stay in the tab. Preset links include the search in their URL. The shared visitor counter receives the tool ID.

## Compare trade and tariff classifications

Under **Worked examples**, open a tariff entry for wood pellets or live ornamental fish, then follow the adjacent Import Trail link to compare importers in that six-digit product group. The footwear and fresh cheese guides also link directly to their groups. These links work without a search and carry no form values. An importer listing cannot identify the exact Canadian tariff item or treatment used for an individual shipment.

[Unroasted, non-decaffeinated coffee from Brazil in 2025](https://coolcode.ca/dutycheck/?code=090111&origin=Brazil&year=2025&classification=HS2022) shows the current edition alongside a historical trade selection. Only the product code, classification, year and origin are needed. A six-digit lookup with several Canadian tariff items waits for a choice. The comparison returns only the six digits and, for matching codes, the supplied year and origin to Import Trail when clicked. No visitor search text is included.

## Check a customs bill

Use the [standalone worksheet](https://coolcode.ca/dutycheck/invoice/) or the same controls [below the tariff search](https://coolcode.ca/dutycheck/#invoice). Choose a [courier](https://coolcode.ca/dutycheck/invoice/#courier), [postal delivery](https://coolcode.ca/dutycheck/invoice/#mail) or [traveller receipt](https://coolcode.ca/dutycheck/invoice/#traveller). Each starts as a fictional example. Start blank clears the selected example. Switching retains edits to each route in memory on that page. The worksheet uses no uploads, storage or URL parameters. The print and CSV actions export the current route only.

Enter CAD amounts to the cent. Use 0 to confirm no charge and leave unknowns blank. The partial gap equals the amount collected minus entered government and service lines plus a separately applied credit. Select “Before credit” and enter the prepaid amount only for a bill that still lists full charges. “Already reduced” ignores any previously entered credit. If either the payment or an applicable credit is missing, the gap is unknown. A positive gap can be a missing line. A negative gap can be a missing credit or duplicated charge. Neither proves an overcharge.

Compare a duty and tax estimate with the government lines, or a quote of the total due with the final amount collected. A government comparison requires both duty and tax. Use like-for-like estimates, especially if the lines already reflect credits. The worksheet does not calculate duties, taxes, tariff eligibility, refunds or shipping. In the mail example, $24 duty and tax plus $9.95 handling accounts for $33.95. In the traveller example, the $45 paid balances with the assessment even though the $40 estimate was lower.

Official context checked December 22, 2026 — [CBSA postal imports and E14](https://www.cbsa-asfc.gc.ca/import/personal-personnel/postal-postale-eng.html), [Canada Post handling](https://www.canadapost-postescanada.ca/cpc/en/support/articles/customs-requirements/customs-duty-taxes-and-exemptions.page), [CBSA traveller estimator](https://www.cbsa-asfc.gc.ca/travel-voyage/dte-acl/est-cal-eng.html) and [refund eligibility](https://www.cbsa-asfc.gc.ca/import/courier/elg-rfnd-rmbrsmnt-eng.html).

## Expand or customize

Edit the route examples and fee selections in `modes` in `web/invoice.mjs`. Recheck the linked guidance before changing examples, including the postal handling amount. All amounts are editable and no rate is applied automatically. The builder inserts `web/worksheet.fragment.html` on both pages. Keep the standalone title and description in `common-pages/manifest.json`, with source links and the illustration in `common-pages/invoice.html`. Update the invoice tests and the marked guide when changing a worked result. This worksheet has no collector and leaves the weekly tariff schedule intact.


The masthead and tab icon use the same local `web/mark.svg` on the search page and guides. Keep it in sync with the dutycheck icon in the CoolCode directory. Edit colours and responsive layout in `web/style.css`, then rebuild and run the browser checks below.

Edit `productHints` in `web/model.mjs` to add everyday alternatives. Each hint has an undotted branch prefix, a display label and matching words. Use `accessoryWords` to restrict accessory hints to queries that actually mention them. Hints supplement literal classification searches and never replace official wording or set a rate. Confirm the suggested branch against the current edition, then add a browser or model check. Link a preset with `?q=computer#lookup` or keep using `?code=6401101100`. Preset links carry the term in the requested URL. Typing and submitting a search stays local.

The reviewed edition, effective date, menu, workbook and official chapter index are configured in `edition/config.json`. The collector verifies the workbook is linked under that edition and date. On a new edition, update that file, check treatment columns in `scripts/collect.py`, reconcile the footwear and cheese example cells with each new official chapter, then refresh and run the tests. A scheduled source check deliberately keeps the named edition; switching editions is a reviewed change. Chapter lists and counts are derived from the actual workbook and official chapter links. The optional CAD field may be absent or blank. A populated CAD field or any missing, duplicate or unfamiliar treatment column stops the check. Unsupported changes in the source schema or a missing exact parent stop publication. The JSON contains no assessment of duty payable; amounts such as cents per kilogram stay distinct from percentages.

## Data and operations

`python scripts/collect.py` downloads and validates the CBSA release, then atomically replaces its compressed snapshot. The workbook SHA-256, official edition, effective date and actual download time are recorded in [data/status.json](https://coolcode.ca/dutycheck/data/status.json). An offline build reuses that checked time. Source tables expand into chapter JSON and a description search index; a code lookup loads only its chapter and shared rate sets. Git history retains the earlier committed editions/checks.

The Pages workflow checks the source Mondays at 16:37 UTC or when manually dispatched with the optional boolean `refresh`. Its separate allowlisted schedule guard covers that workflow and itself. Tests and browser checks precede publishing any refreshed data. The shared CoolCode dashboard maintains watchdog coverage. Pages uses GitHub Actions; validated refresh commits use the Actions bot’s noreply identity.

```sh
node --test tests/*.test.mjs
python -m unittest discover -s tests -v
python scripts/build.py
python tests/browser_smoke.py
```

The collector and offline build use Python's standard library. The browser check uses Playwright and Chromium and accepts `CHROMIUM_EXECUTABLE` for a local browser.
