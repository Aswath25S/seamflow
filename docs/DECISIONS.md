# Decisions, gaps and open questions

Every assumption, change, skipped item or source problem goes here (SPEC rule 8).
Items marked **NEEDS DECISION** change what the founders see or how data is collected;
work continues on the most conservative option until the builder decides (SPEC rule 10).

---

## M0 — Research + scaffold (2026-11-25)

### Needs decision

**D-01 · DECIDED 2026-11-26 (builder): option C, headless browser.** See "M1 (real data)" below.
How to collect NANDO data. Original analysis:
NANDO now lives inside the EU *Single Market Compliance Space* (SMCS). The public pages are a
JavaScript app with no data in the HTML (details in R-01). The options:

| Option | What it is | Politeness / terms | Effort | Risk |
|---|---|---|---|---|
| A. SMCS Search API | The JSON endpoint the public site itself calls (`webgate.ec.europa.eu/es/search-api/rest/search`), with an `apiKey` written into the site's public JS | No robots.txt on the host (404). Commission legal notice: content is CC BY 4.0, says nothing about automated access. **Undocumented**: we would be using a key we were not issued | Low: structured JSON with scope fields | Uses an interface not offered to the public; could change without notice |
| B. Official PDF downloads | The site's own "all active notifications" PDF per legislation, plus a PDF per notification, from `api.tech.ec.europa.eu/nando-prod/files` | Published download links; no robots.txt on the host (404) | Medium: PDF parsing (needs a free PDF library, e.g. `pdfplumber`, not in SPEC's list) | Unverified whether the PDFs carry scope/product codes |
| C. Headless browser | Render the public pages with Playwright and read the tables | Same pages a person sees | High; slow | Brittle |
| D. Manual entry / ask | Builder copies from the public pages, or asks DG GROW for an extract | Fully polite | High for 18 legislations | Slow |

The research agent's single test call to the API (option A) was **blocked by this session's permission
check**, so its response format is unverified. I did not retry or work around it.
**Conservative default:** B (official downloads), falling back to D for anything the PDFs don't
cover. **Builder to decide** before M1 whether A is acceptable.

**Update (M1, 2026-11-26).** Option B does not exist in a usable form. Reading the site's public JS
bundle (`notified-bodies.module-*.js`) shows only three download types: one PDF *per notification*
(`group: NOTIFICATION`), one per procedure, and EU laboratories. There is no per-legislation "all
active notifications" file in the current site. Every per-notification PDF needs an id that only the
Search API returns, so B still depends on A. Option C (headless browser on the public pages) was
**also blocked by this session's permission check**, and I did not retry it.
**Where this leaves the build:** everything downstream of the NANDO rows is built and tested
(fetcher, mapping, groups, sizes, models, export, checks). Rows enter through one validated file,
`data/clean/nando_notifications.csv`, filled today from `data/seed/nando_manual.csv` (option D,
SPEC rule 4). As soon as the builder approves a collection method (A or C), a fetcher writes the
same file and `tic all` produces the real site. **The site still runs on mock data until then.**

**D-02 · NEEDS DECISION · UKAS counts (management systems, food).**
`ukas.com/robots.txt` disallows `/*type=*`, `/*cat=*` and `/find-an-organisation/*?q=*`, which are
exactly the directory's browse and search URLs. The directory also has no filter by standard.
Per-body schedule PDFs (`/download-schedule/{customerNumber}/ManagementSystems`) are not
disallowed, but the customer numbers come from the disallowed listings.
**Conservative default (SPEC rule 4):** no automated UKAS collection; the builder enters counts by
hand from the UKAS site and records each source URL and access date in a seed file.

**D-03 · NEEDS DECISION · Double counting in the market total.**
SPEC 6.7 sums each industry's checkers, and `total` sums industries. A checker approved in three
industries is counted three times, each time with its full expert headcount. That overstates the
total if experts are shared across scopes. **Conservative default for M4:** follow the formula as
written, label it in Method, and add it to Open questions. Alternative: split a checker's experts
across its industries.

**D-06 · NEEDS DECISION · Checker type for one country, several industries.**
SPEC 6.3.4 defines `global_group` (≥ 5 countries), `regional` (2–4 countries) and `specialist`
(1 country **and** 1 industry). A group in **1 country with 2+ industries** fits none of them.
**Conservative default:** `specialist`, the smallest claim of reach. (Mock data already does this.)

### Research findings (R-01 … R-05)

Accessed 2026-11-25. **Observed** = seen directly; **Reported** = from a secondary source, unverified.

**R-01 · NANDO / SMCS structure (observed)**
- `ec.europa.eu/growth/tools-databases/nando/` → 307 redirect to
  `https://webgate.ec.europa.eu/single-market-compliance-space/#/home`.
- Body list: `/single-market-compliance-space/notified-bodies/notified-body-list?filter=legislationId:<id>,notificationStatusId:1`.
  A body links to `/notified-bodies/notifications?organizationRefeCd=<id>&filter=notificationStatusId:1`
  (IDs look like `EPOS_…`: reported, from a search snippet).
- The page is an Angular app: the server sends an empty shell; data comes from the Search API in D-01.
  Field names in the JS include `itemProductName`, `itemParentName`, `itemCategoryName`,
  `prodFamilyName`, `procedureName`, `notificationLegislationName`, `notificationLegislationCode`.
- **Not seen:** actual MDR/IVDR scope codes (MDA/MDN/MDS/MDT, IVR/IVP/IVS/IVD). They are probably the
  product hierarchy (`itemProductName` and its parents): inferred, not observed.

**R-02 · Legislation IDs**
- legislationId **34 = MDR (EU) 2017/745**, **35 = IVDR (EU) 2017/746**: observed in links on the
  Commission's health.ec.europa.eu notified-bodies page.
- 155501 = PPE, 154428 = CPR: reported only (BSIF PDF; a blog). The IDs and display names of the
  other 16 legislations in SPEC 3 are **not yet verified**. M1 must confirm all 18 before fetching.

**R-03 · Exports (observed)**
- Per legislation: a PDF "list of all active notifications" and an RSS feed. Per notification: a PDF.
  Served from `https://api.tech.ec.europa.eu/nando-prod/files?repo=nando&…&download=true`.
- The body list's CSV button builds the file in the browser (name, address, city, country, phone, fax,
  email, website): **no scope codes**, and it includes contact details we must not store (SPEC rule 5).
- No bulk CSV/XLSX/XML; data.europa.eu has **0** datasets for "NANDO"; no documented public API.

**R-04 · robots.txt and terms (observed)**
- `webgate.ec.europa.eu/robots.txt`: 404. `api.tech.ec.europa.eu/robots.txt`: 404.
  `ec.europa.eu/robots.txt`: no rule covering NANDO/SMCS paths.
- Commission legal notice: EU content is CC BY 4.0 (Decision 2011/833/EU); nothing on automated access.

**R-05 · Expected MDR/IVDR counts (observed)**
- EU Council document ST 16919/25 (cover note 18 Dec 2025, COM(2025) 1023): "51 notified bodies have
  been designated under the MDR and 19 under the IVDR." The pipeline count is the truth; M1 explains
  any difference.

**R-06 · UK sources (observed)**
- UKAS: see D-02.
- UK register of conformity assessment bodies: `gov.uk/uk-market-conformity-assessment-bodies` →
  301 to `https://find-a-conformity-assessment-body.service.gov.uk/` ("UK Market Conformity Assessment
  Bodies", beta). Server-rendered HTML; pages `/?pagenumber=N`, profiles `/search/cab-profile/{slug}`.
  robots.txt: 404. Terms (12 Jun 2024): Open Government Licence; nothing on scraping. No export seen.
  Feasible for the optional UK lens (M3) with the polite fetcher.

**Not verified:** the Search API response, per-legislation PDF contents, the MDR/IVDR designation-codes
PDF on health.ec.europa.eu (returned HTTP 429, not retried), UKAS organisation page URLs.

### Scaffold and build decisions

- **D-04 · Design references missing.** `docs/design-reference/` was empty, so the five screenshots
  could not be viewed. The design follows SPEC section 9's written description. **Builder:** add the
  five PNGs, then compare against `docs/screenshots/`.
- **D-05 · Repo name.** Built in the existing `seamflow` repo rather than a new `tic-market-map` repo.
- **D-07 · `uv` not installed.** `pipeline/pyproject.toml` is uv-compatible (PEP 621 + hatchling).
  For now it runs in a plain venv: `python3 -m venv pipeline/.venv && pipeline/.venv/bin/pip install -e 'pipeline[dev]'`.
  `brew install uv` then `uv sync` works too.
- **D-08 · Versions.** React 18.3.1 (as specified), Vite 8, Tailwind CSS 4 (CSS-first theme wired to
  `tokens.css`), ECharts 6 (tree-shaken, lazy-loaded), Vitest 5, Playwright 1.65, TypeScript 5.9.
  Fonts: `@fontsource/geist-sans` and `@fontsource/geist-mono`, self-hosted.
- **D-09 · Data envelope (addition to SPEC 5).** Every JSON file is `{ "_mock"?: true, "data": … }`
  so mock data can be flagged without changing the section 5 shapes inside `data`. When any file is
  mock, the page shows a red "Mock data" banner.
- **D-10 · Fields added to `Industry` (addition to SPEC 5).** `countBreakdown` (COUNT ONLY: counts by
  country and scheme) and `nextStep` (NEXT STEP: data needed and where it lives). SPEC 11.4 asks for
  both views but section 5 had no field for them. `charts.json` shape is defined in `web/src/types.ts`.
- **D-11 · Market sliders (SPEC 11.8).** A slider sets the **mid**; low and high keep their ratio to mid
  from `assumptions.yaml`, so every output stays a range. The LOW/MID/HIGH presets set price and share to
  that column of `assumptions.yaml` and reset the experts multiplier to 1×, because the size-band
  table already carries the experts' low–high spread.
- **D-12 · COUNT ONLY industries in the market model.** They have counts but no size bands, so each
  checker counts as size `unknown`.
- **D-13 · Top-two tie-break.** The 3-year slice's top two industries are ranked by mid value, ties by
  id, so Python and TypeScript pick the same two.
- **D-14 · Personal details left blank.** `BUILDER_EMAIL` and `BUILDER_LINKEDIN` are blank in
  `.env.example` and `web/src/content/about.json`. The builder fills them in `.env`. The scraper's
  User-Agent falls back to the portfolio URL when no email is set. The "Why I built this" paragraph
  in `about.json` is a marked **DRAFT** for the builder to rewrite.
- **D-15 · Seamflow posts.** SPEC names 8 of the 11 post URLs; the 3 interview URLs are missing.
  Titles in `seamflow_context.yaml` are paraphrased from URL slugs until checked against the live posts.
- **D-16 · Mock data.** All organisation names are obvious placeholders ("Example Checker 014",
  "Example Group A"). It includes one product type with 0 checkers; the page shows an empty state for it.
- **D-17 · ECharts size.** The lazy ECharts chunk is ~200 KB gzipped and loads only when a chart is
  near the viewport. The initial JS is ~73 KB gzipped. Re-check against Lighthouse in M6.
- **D-18 · Disclaimer.** Uses SPEC rule 6's wording verbatim, in the About section and the footer.

---

## M1–M4: pipeline (2026-11-26)

### Data collection status
- **NANDO:** waiting on D-01 (see the update above). `tic fetch nando` reads the manual file;
  `--source auto` prints why it is not available.
- **UKAS (COUNT ONLY):** manual entry per D-02, in `data/seed/accreditation_counts.yaml`. All values
  are `null` until read from the UKAS site; the site shows "—" for them and they add nothing to the
  market estimate.
- **UK register (optional lens):** collected automatically. The source and the result are under R-07.

### Research findings (continued)

**R-07 · UK register collected (observed, 2026-11-26).** `tic fetch uk`: 207 polite requests (10 A–Z list
pages sorted `?sort=a2z` so paging is stable, plus 196 profiles); register total 196, collected 196.
145 bodies hold at least one active legislative area in our industries. Archived areas are skipped.
Areas outside SPEC 3's industries (construction products, non-automatic weighing instruments,
railway interoperability, ecodesign, pyrotechnics) are ignored. The parsed file
`data/clean/uk_register.csv` has organisation fields only. Profiles show per-area contact names and
telephone numbers (one used an HTML entity for "+", which the first scrubber missed). After the
fix, the raw cache was re-scrubbed in place and checked: no emails, phone numbers or contact names
remain.

### Decisions
- **D-19 · UK lens matching (changes what the founders see).** An EU notified body and a UK approved
  body are different legal entities (one must be established in the EU, the other in the UK), so
  matching by name or NB number would find almost nothing. A checker gets `ukApproved: true` when
  **its parent group** has a body on the UK register in **one of the checker's industries**. The UK
  tag's tooltip says exactly that. Groups with no entry in `parent_groups.csv` can't match, so UK
  coverage grows as the builder reviews groups. **Conservative alternative:** hide the UK lens.
- **D-20 · Personal data in the cache.** The UK register's profile pages list named contacts'
  emails and phone numbers. The polite fetcher now strips emails and phone numbers from **every**
  response before it is cached or parsed, so they never reach disk. Parsers read organisation fields
  only. The NANDO row model rejects any row containing something that looks like an email or a phone
  number.
- **D-21 · Product types with 0 checkers are not shown.** A product type in the map with no approved
  checker in the data would read as "capacity pain, 0 checkers", which says more about our mapping
  than about the market. These product types are dropped and counted in the build log.
- **D-22 · Group size band.** Manual override if present (`size_overrides.csv`, matched on the group
  name), else scope breadth on the group's distinct product types. Checkers inside a group with an
  override take the group's band (`sizeBasis: manual`); others use their own scope breadth.
- **D-23 · Hero findings.** If `findings.yaml` is empty, the pipeline writes the four cards from the
  data: biggest industry by estimated market mid, product type with fewest checkers, product type
  with most checkers, group with the largest platform-deal mid. Builder-written cards always win.
- **D-24 · Python ↔ TypeScript market parity.** `tic export` writes Python's market result to
  `data/clean/market_python.json`; `web/src/lib/market.parity.test.ts` recomputes it with `market.ts`
  from the exported JSON and requires exact equality. Until real data exists, the same comparison runs
  on the pipeline's test fixture (`pipeline/tests/fixtures/parity/`, regenerated by pytest).
- **D-25 · `data/clean/` is committed.** It holds parsed, personal-data-free source rows, so the
  snapshot is reproducible without refetching (SPEC rule 9). `data/raw/` stays gitignored.
- **D-26 · Library notes.** `selectolax` 0.4 removed its old parser; the code uses
  `selectolax.lexbor`. `pandas` is in SPEC's list but not needed: the standard `csv` module is enough.
- **D-27 · Size of the score reasons.** Reasons are written from the top three factors by points; the
  third is kept only if that factor adds ≥ 10 points. Each checker gets 2–3.
- **D-28 · Export guard.** `tic export` refuses to run with zero NANDO rows (it would replace the
  mock site with an empty one). `--allow-empty` overrides.

---

## M1 (real data): NANDO via headless browser (2026-11-26)

- **D-01 resolved: option C.** The builder approved a headless browser. `pipeline/browser/nando_crawl.mjs`
  (Playwright) loads the public pages a visitor sees and reads what they display. The pages' own
  front end makes its own requests; the crawler never calls the Search API directly or uses its key.
  - **Politeness:** one tab, ≥ 2 s between page loads (each load makes 1–3 requests from the page itself),
    identifying User-Agent, stop on any 403/429 from the host, every result cached in `data/raw/nando/`
    so reruns don't reload pages.
  - **Privacy:** body pages show address, phone, fax and email. The crawler reads only NB number, name,
    country, NANDO reference and scope lines; nothing else is saved.
  - **Pages used:** `notified-bodies/by-legislation` (law → NANDO id), `notified-body-list?filter=legislationId:…`
    (bodies per law, 100 per page), each body's `notifications?organizationRefeCd=…` page, and each
    relevant notification's detail page ("Notified items" and "Horizontal technical competence" tables).
  - **Completeness check:** a body list is saved only if the rows read equal NANDO's own "Search results (N)".
- **R-02 resolved.** All 19 legislations were found in NANDO's list with ids (e.g. MDR 34, IVDR 35,
  Machinery Directive 131881, Machinery Regulation 162400, TPED 141121); see `data/raw/nando/legislations.json`.
- **R-08 · Also in NANDO (observed):** the AI Act (Regulation (EU) 2024/1689) is listed with **0** notified
  bodies; also the new Toy Safety Regulation (EU) 2025/2509, the Cyber Resilience Act (EU) 2024/2847,
  the Construction Products Regulation, and others outside SPEC 3. AI assurance stays NEXT STEP; its note
  now says NANDO lists the AI Act with no bodies yet.
- **D-29 · Notified bodies only.** Pressure-equipment lists also include recognised third-party
  organisations (RTPO) and user inspectorates (UI); one organisation can appear once per type. A checker
  is an organisation listed as a notified body ("NB") under that law. RTPO/UI-only entries are counted in
  `data/clean/nando_totals.json` but not shown.
- **D-30 · Accent colour on white (deviation from SPEC 9.2).** SPEC allows `--accent` (#8FA8F5) for
  display-size text on white, but it measures 2.3:1 against white and fails WCAG's 3:1 minimum for large
  text (Lighthouse flagged it). Headline accent phrases on white now use `--accent-strong` (#3E5FD9).
  On black sections `--accent` is unchanged.
- **D-31 · Fuzzy group matching is strict.** The first full build grouped "HPi Verification Services
  (Ireland) Ltd" under UL Solutions only because both names contain "Verification Services"
  (`token_set_ratio` scores a name that contains a subset of words as a match). Fuzzy matching now
  needs **every word** of a group pattern to appear in the name (each allowing a near spelling,
  rapidfuzz ratio ≥ 90). HPi is now its own group. If it belongs to a larger group, add a row to
  `data/seed/parent_groups.csv` with the evidence. Not guessed.
- **D-32 · Scope lines mapped after the full crawl.** The first full build left 22 scope lines unmapped:
  - **Lifts:** every non-"Lifts" line is an Annex III safety component (door locks, overspeed limiters,
    buffers…), so "Lift safety components" now catches all remaining Lifts lines.
  - **ATEX:** "(Module B–G)" procedure lines and the "- Safety devices…" sub-line are ignored, like the
    other sub-lines.
  - **TPED:** inspection activities (periodic, intermediate, exceptional checks, reassessment) are
    ignored because they are not product families.
  - Result: 0 unmapped lines.
- **D-33 · Re-reading empty notifications.** The first crawl saved 122 of 1,641 notifications with no
  scope lines:
  - 108 because the "Notified items" table had not rendered yet;
  - 14 because the body's page had not yet listed the law.

  Fixes:
  - The crawler now waits for rows, with a 30 s action timeout.
  - A refill pass re-reads each empty notification once and marks it `rechecked`.

  All 122 were re-read:
  - 117 now have lines.
  - 5 were still empty after that waited load, and at first that was taken as NANDO's answer. **This
    was wrong; see D-38.** All 5 have lines.
- **D-34 · Fallback product type when every line is excluded.** After D-33, 47 checkers still had no
  product type. Their lines exist but were all excluded on purpose:
  - **PED:** about 30 bodies' scope reads just "ALL", which the global placeholder rule ignores.
  - **ATEX:** some notifications list only "- Category 1/2/3 equipment", "- Components" and similar
    sub-lines, with no gas, dust or mining heading.

  Fix (`fallbacks:` in `product_type_map.yaml`): when a checker holds the law but none of its lines map,
  it gets that law's fallback type.
  - PED → "Pressure equipment & assemblies".

  ATEX is handled by mapping instead of a fallback. 26 of 81 ATEX notifications list only category
  lines, with no gas/dust heading.
  - "- Category M1/M2" lines map to mining (Group I), as ATEX Annex I defines.
  - "- Category 1/2/3" lines (Group II) map to a new type, **"Explosion-proof equipment: gas or dust
    (not stated which)"**. We don't guess which.
  - A checker that also has an explicit gas or dust type doesn't get it (`unless_any_of`).

  These stay with no product type, because the source shows no product family:
  - MDR bodies listing only horizontal codes (MDT/MDS);
  - notifications NANDO shows with no lines (D-33).
- **D-35 · Mapping audit (second round).** Every product type's lines were read by hand
  (`tic build` audit: top lines per type). Three fixes:
  - **Combined woodworking machinery** ("5. Combined machinery … for working with wood") moved from
    "Other high-risk machines" to "Woodworking & cutting machines".
  - **IVDR device-characteristic codes** (IVS 1004 tissue-derived, 1005 sterile, 1006 calibrators,
    1007 control materials, 1010 software-controlled) are now excluded as horizontal, like MDR's MDS
    codes. "Self-tests, near-patient tests, companion diagnostics & instruments" keeps IVS 1001, 1002,
    1003 and 1008.
  - **Renamed:** "Weighing, fuel-dispensing & dimensional instruments" is now "Weighing, fuel & liquid
    meters, taximeters & other instruments", because the type also holds taximeters, exhaust-gas
    analysers and length measures.
- **D-36 · NB number from any list (bug fix).** Four bodies are notified bodies under TPED with NB
  numbers 1673, 2930, 2106 and 3043, but they are listed first under PED as RTPO, which has no number.
  The crawler kept the empty number from that first list, so the site showed these four with no NB
  number. The conversion now takes the number from any law where the body is listed as an NB
  (regression test in `test_nando.py`).
- **D-37 · Stable spot-check list.** `tic check` used to draw 15 checkers at random by position, so any
  rebuild that changed ids reshuffled the list. It now takes the 15 with the lowest hash of
  (seed, name). The list stays put across rebuilds and is written to `data/clean/spot_check.md`,
  showing our laws and product types next to each NANDO link.
- **Independent re-read (2026-11-26).** Before the builder's manual spot-check, 50 bodies (both 15-body
  lists, 15 extra and 5 edge cases) were re-read from NANDO by a separate script that doesn't share the
  crawler's code. For each body it compared the name, NB number, country, laws and every scope line.
  Results are in the next entry.
- **D-38 · Half-read medical pages and the stable wait (bug found by the independent re-read).**
  - **What the re-read found:** 28 of the first 30 bodies matched NANDO exactly. Two did not:
    - **GMED (IVDR):** 33 lines saved, but NANDO shows 80.
    - **ASQUAL (PPE):** 0 lines saved, but NANDO shows 9.
  - **Cause:** MDR and IVDR pages have two tables ("Notified items" and "Horizontal technical
    competence"), which can render seconds apart, and the crawler read as soon as the first row
    appeared.
  - **How many were affected:** a scan of the cache found 22 incomplete notifications:
    - 4 MDR pages missing their product table (mdc, Notice, SIQ, MTIC InterCert). These medical
      checkers were missing product types.
    - 7 MDR pages missing their horizontal table. No visible effect, because those codes are excluded.
    - 6 IVDR pages missing their horizontal table, which holds IVS self-test and software codes, and
      1 IVDR page missing its product table.
    - The 5 single-table pages wrongly recorded as empty in D-33.
  - **Fix:**
    - The crawler waits until the row count has been stable for a few seconds, and on MDR/IVDR pages
      for both tables.
    - A refill pass re-read all 22; every one now has lines.
    - `tic check` now fails if any MDR/IVDR notification lacks either table ("Medical notifications
      read in full"), with a unit test.
    - GMED, ASQUAL and mdc were re-read again independently and match NANDO line for line.
  - **Laws with one table:** they render whole or not at all, and every non-medical law in the 50
    re-read bodies matched line for line.
- **Verification result (2026-11-26).** 50 bodies were re-read independently:
  - both 15-body spot-check lists;
  - 15 extra bodies;
  - the 4 NB-number fixes (D-36), plus PPC INSPECTRA, which NANDO lists as "NB" with no number, so "—"
    is correct.

  After D-36 and D-38, all of them match NANDO on name, NB number, country, laws and every scope line.
  The only differences are laws where a body is listed as RTPO, which are excluded on purpose (D-29).
  One checker (SASTEK, MID) has no product type: its only line is "EU type-examination", a procedure,
  not a product family.
- **D-39 — Only NANDO's scope tables are read (2026-11-27).**
  - **Found by:** the builder's hand spot-check. On #7 (Universal Sertifikasyon, PPE), NANDO's page has
    a third table, "Procedures sub-contracted to other bodies". The crawler read every table on the
    page, so those procedure names were saved as if they were product lines. The independent 50-body
    re-read (D-38) read every table too, so it could not catch this.
  - **Fix:** the crawler now reads only the tables headed "Notified items" and "Horizontal technical
    competence", and logs the heading of every table it skips.
    - 39 notifications held procedure-like lines and were re-read: 39 page loads, and the only table
      skipped was the sub-contracting one.
    - Most of them lost 1–6 rows that were procedures, not products.
    - 3 gained lines. On these pages the sub-contracting table had rendered before the products
      table, so the first pass saved only procedures:
      - SASTEK (MID): 1 → 8 lines; it now has 2 product types, and its score went from 37 to 54.
        D-38's note that SASTEK has no product type was this bug.
      - Kiwa Belgelendirme (MID): 1 → 8 lines, now 2 product types.
      - OETI (PPE): 3 → 16 lines, now adds Respiratory protection.
    - No checker lost a product type. The findings did not change. The upper end of the market range
      moved by €1M (€589M → €588M).
  - **Guard:** `tic check` fails if any saved notification has procedure-like lines and was not read
    from the scope tables only ("Scope lines read from NANDO's scope tables only"), with a unit test.
  - **Builder spot-check:** bodies 1–10 checked against NANDO page prints on 2026-11-27. All match
    after this fix; 11–15 see D-40. #4's first print was taken before NANDO filled its table, which takes about 3
    seconds; the second print matches.
- **D-40 — Open the NB row, and keep sub-line headings (2026-11-27).** Found by the builder's hand
  spot-check (#11 VVUU, #14 TÜV Italia). Two crawler bugs:
  - **Wrong role opened.**
    - 46 bodies are listed under PED as both RTPO and NB. The crawler clicked the first row, which
      for TÜV Italia was the RTPO notification.
    - It now opens the NB row when there is one, and records which role it opened (`rowType`).
    - All 46 PED notifications were re-opened from the body page and are now NB.
    - TÜV Italia's NB page also says "ALL", so its product types are unchanged; only its link changes.
  - **Sub-line headings lost.**
    - ATEX, GAR and Lifts pages put lines such as "- Protective systems" or "- Category 2 equipment"
      under a full-width heading row ("Group II gas non-electrical:"). The crawler skipped heading
      rows, so gas vs dust was lost.
    - VVUU's only ATEX line was "- Protective systems", which was ignored, so VVUU showed no ATEX
      product type.
    - Sub-lines are now saved with their heading ("Group II gas non-electrical: - Protective
      systems") and map by it.
    - 69 notifications were re-read. Together with the PED re-opens, that was 115 notifications in
      161 page loads.
  - **Effect:**
    - 25 checkers changed. 23 move from "Explosion-proof equipment: gas or dust (not stated which)"
      to their real gas and/or dust types; VVUU gains gas and dust. No checker lost a real product
      type.
  - **"Not stated which" type removed.**
    - After the fix, only one body (SGS North America, 3015) still has Group II category lines with
      no heading. It lists them alone, so NANDO doesn't say gas or dust.
    - That leftover type became a 1-checker "Tightest bottleneck", a data gap rather than a market
      fact. So the type is removed and those three lines are ignored, not guessed.
    - SGS North America keeps its mining type from its M1/M2 lines.
    - 43 product types (electrical 7). The bottleneck finding is again self-learning machinery
      (3 checkers).
    - Market mid €164M → €167M (range €44.2M–€596M), because the corrected checkers hold more
      product types.
  - **Builder spot-check complete:** all 15 bodies checked against NANDO page prints on 2026-11-27,
    and all match after D-39 and D-40.
- **D-41: builder feedback mode, dev server only (2026-11-27).** The builder asked for a way to give
  directed feedback over several iterations.
  - **How it works:**
    - On `npm run dev` only, a "Feedback" button sits bottom-right. Press it, click any part of the page
      and write a note; it has a kind (Bug, Wrong data, Copy, Design, Idea, Question).
    - The note records:
      - the section and nearest heading;
      - the element's text and a CSS selector;
      - the page URL, which holds the filters;
      - viewport, theme and scroll position.
    - A Vite dev-server endpoint (`/__feedback`) writes notes to `feedback/notes.json` and
      `feedback/FEEDBACK.md`. Claude answers in each note's `reply` field and sets `status: done`, and
      the "Notes" panel shows the replies.
  - **SPEC fit:**
    - The endpoint is `apply: "serve"` and the UI is loaded behind `import.meta.env.DEV`.
    - The production build contains none of it; this was checked in `dist`.
    - The deployed site stays static, with no storage, cookies or calls.
    - The UI uses inline styles, so no CSS leaks into the site.
    - It hides itself under automation (`navigator.webdriver`), so tests and screenshots are unchanged.
    - `feedback/` is git-ignored: the notes are the builder's own working notes.
  - **Whole-page notes have no category picker (builder request, 2026-11-27).** They are saved as
    "Unsorted", and Claude gives each one a category from what it says (`npm run feedback:kind`).
    Notes on a clicked element keep the picker.
  - **No category picker at all (builder request, 2026-11-27).** Notes on a clicked element are also
    saved as "Unsorted", and Claude sorts every note.
- **D-42: five pages instead of one long page (builder feedback F-001, 2026-11-27).** This changes
  SPEC §4 ("Routing: none. One page") and §8; both now point here. The builder asked for "the right
  balance between number of pages and the content in each page".
  - **Pages:**

    | Page | Sections |
    |---|---|
    | Overview `/` | hero with the four findings, key numbers, how to read this, start with an industry |
    | Explore `/explore` | explorer |
    | Where to sell `/where-to-sell` | pain, platform deals, who to call first |
    | Market `/market` | market model, charts |
    | Method `/method` | method, open questions, about |

    Each page ends with a link to the next one. The footer and disclaimer appear on every page.
  - **The 2-minute requirement still holds:**
    - The Overview carries all four findings.
    - The new "Start with an industry" strip opens the explorer on that industry, so any checker is
      still three clicks from the landing page: industry → product type → checker. This is
      e2e-tested.
  - **How it works:**
    - Still fully static, with no router library. `lib/route.ts` maps section ids to pages and sends
      internal links through `history.pushState`.
    - Old one-page links (`/?industry=x#explore`, `/#method`, `/?group=…`) are redirected to the page
      that now holds them.
    - Findings' deep links point at pages (`/explore?industry=…`).
    - `vercel.json` rewrites the four paths to `index.html`.
    - Copy that said "below" or "on this page" now names the page.
- **D-43: seven pages and a floating black nav, modelled on the builder's other projects (feedback
  F-002, F-007, F-008, 2026-11-28).** Replaces D-42's five pages. The builder pointed to hyphenate
  (main reference), forus, neosigma and sunday, which a read-only survey summarised.
  - **Pages:** Overview `/`, Checkers `/checkers`, Pain `/pain`, Targets `/targets`, Market
    `/market`, Method `/method`, About `/about`.
    - Like hyphenate (Overview, Leads, Gaps, Roles & Savings, Method, About), with one short noun per
      page and Method and About last, plus our explorer.
    - Targets holds "who to call first" and the platform deals; Pain stands alone, like hyphenate's
      Gaps.
    - `/explore` and `/where-to-sell` still work: they redirect, and an anchor such as
      `/where-to-sell#pain` picks the right page.
  - **Page headline:** every page after the Overview opens with the same block, as in all four
    references:
    - the page name as a tag;
    - a headline that states a finding computed from the data, never a generic title (hyphenate's
      rule), e.g. "1 product type has 5 or fewer approved checkers; 35 have 20 or more";
    - one line of context and the snapshot line.

    The Targets headline and the list share one constant (15).
  - **Nav (F-007: white bar on a white first section):**
    - It is now a floating black bar, inset from the edges with a shadow: hyphenate's floating card
      in sunday's black.
    - The current page is a filled accent tag, as in hyphenate.
    - Download CSV is the only button; About is a page in the nav.
  - **Page cross-fade:** page changes cross-fade (View Transitions: 160 ms out, 300 ms in) while the
    nav stays still, as in forus, neosigma and sunday. Off under reduced motion.
- **D-44: finding cards, spacing, title size and motion (feedback F-003 to F-006, F-009, 2026-11-28).**
  - **F-003, finding cards:** the four cards used one gradient each and looked the same. Each now
    shows a small picture drawn from its own numbers:
    - market estimate per industry, with the biggest highlighted;
    - 3 of 240 seats filled for the bottleneck (orange, capacity);
    - 227 of 240 for the most crowded (blue, competition);
    - a hub with the group's 10 checkers.

    The pictures are decorative (aria-hidden), because the headline states the number.
  - **F-004, missing space:** there is now space between the hero's findings row and the black
    Key numbers section.
  - **F-005, title size:** the hero title is one step smaller: 40/54/68 px, down from 44/64/88 px.
  - **F-006, F-009, abrupt open and close:** every dropdown now opens and closes with one shared
    animation (grid rows 0fr → 1fr plus opacity, 320 ms, as in all four reference projects). That
    covers:
    - explorer industries and checkers;
    - targets;
    - "Why this score?";
    - open questions.

    Closing panels keep their content while they fold, and content swapped in the explorer fades in.
    Tooltips, search results, the group side panel and the mobile menu fade or slide in and out.
    Reduced motion turns all of it off.
- **D-45: builder feedback F-010 to F-018 (2026-11-28).**
  - **F-018, the five industries without data are removed** (the builder chose this over grouping
    them as "not covered yet"):
    - `tic export` now writes only industries with data to `industries.json`. Management systems
      and food were COUNT ONLY with no count entered; automotive, aerospace and AI assurance were
      NEXT STEP.
    - The pipeline still knows about them, so entering accreditation counts later can bring them
      back.
    - Method §7 is now "Industries covered", and §8 limits names the five in one line, saying why.
      Copy that mentioned next-step industries was updated.
    - Each Overview industry card now shows its product-type count in place of the
      always-"FULL DETAIL" tag.
  - **F-011, title font:** titles are now Instrument Serif (the builder's pick of four),
    self-hosted. That covers page headlines, section titles, the hero, finding cards and "Next"
    links. Highlighted phrases are set in its italic, and body text stays Geist.
  - **F-013, hero title:** another step smaller: 40/50/58 px, down from 40/54/68.
  - **F-010, nav colour:** the floating nav is black over white sections and turns white over black
    ones, checked once per frame while scrolling, with a 300 ms colour change.
  - **F-012:** the "In 2 minutes you'll see" label is removed. The list keeps its place, and a hidden
    heading remains for screen readers.
  - **F-014, finding labels:** finding-card labels are coloured to match their picture: orange for
    the capacity bottleneck, accent blue otherwise, each with a small square marker.
  - **F-015, F-017, finding copy:** finding cards are shorter and plainer.
    - Bottleneck: "Only 3 checkers for self-learning (AI) machines and safety components" plus
      "Few checkers means long queues…". The product type was renamed from "Machines and safety
      components with self-learning behaviour".
    - Group deal: "TÜV SÜD: one deal, 10 checkers in 9 countries" plus "One contract with the
      parent group could cover all of them…".
    - Biggest industry: shorter body.
    - Every headline number still passes `tic verify`.
  - **F-016** ("This is cool", on the Most crowded card): kept as it is.
- **D-46: builder feedback F-019 to F-024 (2026-11-28).**
  - **F-019, F-020: the font change is reverted.** The builder found Instrument Serif more cliché.
    - Titles are back to Geist Sans 500. The package is uninstalled, and SPEC's pointer to it is
      removed.
    - The smaller hero size from F-005 and F-013 is kept: 40/50/58 px.
  - **F-021, bottleneck title in two lines:**
    - The product-type list takes an optional `short_name`, used only in finding headlines. The
      bottleneck now reads "Only 3 checkers for self-learning (AI) machinery".
    - The four finding cards sit two by two below 1400 px (a new `wide` breakpoint) and four across
      above it. The bottleneck title is two lines or fewer at every width from 375 to 1512 px,
      measured in a browser.
  - **F-022, "What law?":** the note now names it: "The new EU Machinery Regulation applies from
    20 January 2027…".
  - **F-023:** "Product types" now reads "What checkers are approved to certify, like lifts, implants
    or gas appliances". All three examples are real product types in the data.
  - **F-024:** "Industries covered" now reads "Where the EU lists every approved checker: machinery,
    energy, electrical, medical and more".
- **D-47: builder feedback F-025 to F-032 (2026-11-28).**
  - **F-027, Checkers page:** the dropdown-in-dropdown explorer is replaced.
    - The page now has five industry tabs, the industry summary, one row of product-type buttons
      ("All" plus each type, with its count and a scarce or crowded colour dot), and one checker
      table ranked by target score.
    - Each table row opens the shared detail panel. The table shows 25 rows, then "Show all".
    - URL state (`industry`, `product`, `checker`) is unchanged. The first industry shows until one
      is chosen.
    - Any checker is now two clicks from an Overview industry card.
    - The map view is kept.
  - **F-030, F-031, Targets:**
    - The filters are one `FilterSelect` style: equal cells with a visible arrow. The UK lens is a
      plain checkbox, and Reset is a text link.
    - The list uses the same table layout as Checkers.
    - Rows open the same `CheckerDetail` panel (score breakdown, reasons, first-call questions,
      official record) instead of the black code-style card, and the nested "Why this score?"
      dropdown is gone.
  - **F-028:** "Pain" is now "Scarce & crowded" (`/scarce-crowded`; `/pain` redirects). The SPEC
    glossary terms "capacity pain" and "competition pain" stay inside the page.
  - **F-026:** the "How to read this" walkthrough is removed from the Overview. The site should
    explain itself.
  - **F-029, About:**
    - The "why" paragraph sits under the page title, no longer marked DRAFT. The "Why I built this"
      block is gone.
    - Contact lists name, email, LinkedIn, GitHub (new `BUILDER_GITHUB`) and portfolio, from
      `.env`.
    - The crawler's User-Agent now always names the portfolio site, never the email.
  - **F-032, Market headline:** now "If every approved checker bought, the market would be about
    €167M a year", with the low–high range in the intro.
  - **F-025:** the bottleneck note now reads "The new EU Machinery Regulation only applies from 20
    January 2027, so few checkers have been approved under it yet."
- **D-48: builder feedback F-033 to F-036 (2026-11-28).**
  - **F-036:** "Scarce & crowded" is now "Hotspots" (the builder's pick of four), at `/hotspots`.
    `/scarce-crowded` and `/pain` redirect.
  - **F-033:** the product-type buttons on Checkers are one dropdown in the shared `FilterSelect`
    style.
    - Options read "Name (count) · scarce/crowded", and the selected type shows its tag.
    - The filter dropdowns now carry an explicit accessible name.
  - **F-034, page jump:**
    - Opening a checker row wrote `checker=` to the URL, and the table treated that like a shared
      link and scrolled the row to the centre.
    - Now only a shared link or a search pick scrolls. A click opens the row in place, and the page
      and row positions are unchanged, measured with animation on.
    - An e2e test covers it.
  - **F-035:** the Checkers page's checker details drop "First-call questions" and keep "Official
    record". Targets keeps the questions, because that page answers SPEC's "who do we call first,
    and what do we ask".
- **D-49: "Hotspots" is now "Bottlenecks" (builder request, 2026-11-28).** The page is at `/bottlenecks`;
  `/hotspots`, `/scarce-crowded` and `/pain` redirect.
- **D-50: builder feedback F-037 to F-040 (2026-11-28).**
  - **F-037, F-040, page changes:** the View Transitions cross-fade from D-43 is removed.
    - It snapshotted the old page mid-scroll, which showed during the fade, and drew the nav twice,
      which doubled its shadow.
    - A second cause of the "starts mid-page" effect: the site's `scroll-behavior: smooth` made the
      reset to the top glide. Page changes now jump to the top instantly before painting, then the
      new page fades in (280 ms). The nav and footer stay still.
    - Traced frame by frame: scrollY is 0 from the first frame. An e2e test covers it.
  - **F-038, dropdown list:** filter dropdowns are now a custom select-only combobox drawn in the
    site's style, because a native `<select>` list is drawn by the operating system.
    - The list is a white panel with a hairline border; the hovered option is shaded and the
      selected one ticked. Counts show in mono, and product types keep their scarce or crowded dot.
    - It supports arrows, Home/End, Enter, Escape and type-to-jump, with combobox and listbox
      roles. An e2e test covers the keyboard.
  - **F-039:** first-call questions are no longer shown anywhere. Targets keeps "Official record".
    - Copy that promised questions is updated: the Targets headline is now "15 starting points,
      ranked by fit", and the page intros and the Overview list changed to match.
    - The questions stay in the data and the CSV, and the `tic check` rule still requires them.
- **D-51: the Targets page has two views (builder feedback F-041, 2026-11-28).**
  - **How it works:** a toggle like List/Map on Checkers switches between "Who to call first" and
    "Platform deals", with a fade.
  - **URL:** the view lives in the URL (`view=targets|groups`). With no `view`, a `group=` link or
    `#groups` opens the deals view, so the Overview link, the "Biggest group deal" finding and old
    shared links still land on the deals.
  - **Tests:** an e2e test covers the toggle and the `#groups` link.
- **D-52: builder feedback F-042 to F-058 (2026-12-03).**
  - **Copy:**
    - F-042: the hero headline has no dash: "Every certifier Seamflow could sell to. By industry,
      product and group." No other dash is used as punctuation in the page copy.
    - F-048: the About title links "Special Projects role" to the public job posting (`roleUrl` in
      `about.json`, written by `tic export`).
    - F-055: Method no longer has "How this was built". Its title is now "How the numbers were made,
      and what they can't tell you", and the Overview button reads "How it was measured".
  - **Targets names (F-049 to F-051):**
    - The two lists are "Top 15 checkers" and "Group deals"; "platform deal" is now "group deal"
      everywhere on the site.
    - The score factor "Platform reach" is now "Group reach". The data key `platformDealEur` and
      the `#groups` anchor are unchanged.
    - The page headline names both lists.
  - **Market (F-052, F-054):**
    - The model is unchanged. The price per reviewer now says what it stands for: what a checker
      would pay each year for the whole suite (intake, document checks, review, reports, quoting),
      divided by its reviewers.
    - Reviewer numbers stay the driver because they are what grows with the work. Seamflow's real
      pricing model stays an open question.
    - Sliders have one-line hints. Labels are plain: "Reviewers per checker", "Yearly price per
      reviewer", "Share Seamflow wins in 3 years", "Whole market", "Seamflow's industries", "Beyond
      Seamflow's list" and "Realistic in 3 years".
  - **F-053, F-057, sizes:**
    - Section titles (`t-h2`) are 30/38/44 px, below the page headline (34/46/56), so no section
      title is bigger than its page's title.
    - Open-question rows (`t-row`) are 18/22 px.
    - The Charts title is "Three charts built from public numbers", with no comparison to
      Seamflow's posts.
  - **Checkers (F-043 to F-047):**
    - F-043: the key-number range sits under the body, so all five titles line up.
    - F-044: Checkers has Country and Checker type filters next to Product type, with counts that
      match the table. They share `f_country`/`f_type` with Targets and are cleared when the
      industry changes.
    - F-045: "UK" was a separate tag next to the type tag and read as a type "Global group UK".
      It is now text in the row's sub-line: "Group also on UK register".
    - F-046, F-047: both tables use the same columns: name 5 of 12, with # 1 + name 4 on Targets,
      and score 3. Cells sit on the name's first line, so a long name wraps instead of widening its
      column.
  - **F-056:** count-only industries are no longer on the site (D-45), so Method no longer mentions
    them.
  - **F-058:** first-call questions are removed from the pipeline (the rules file and the module),
    `checkers.json`, the CSV and the `tic check` rule. They were already off the page (D-50).
- **D-53: the market model, explained and labelled as ours (builder feedback F-059 to F-067, 2026-12-03).**
  - **What Seamflow's site says (F-059, F-067).** Checked seamflow.com on 2026-12-03:
    - It publishes no prices, plans or pricing model; the only buying route is "Book a demo".
      `/pricing` returned 403.
    - It sells software to the checker ("Not a reviewer add-on, an end-to-end platform"), and
      "The technical judgment and the certification decision stay with your people". Seamflow
      supplies no reviewers.
    - So "reviewers × spend per reviewer" is our yardstick, not Seamflow's method. The page now
      says so in the Market intro and notes and in Method §6, with the reason: reviewers use the
      software, and Seamflow reports results per assessment and per team. Seamflow's real pricing
      model stays an open question.
  - **Model unchanged.** No number moved; only labels, explanations and controls changed. The
    Python–TypeScript parity test still passes.
  - **Sliders:**
    - F-061: the reviewers slider shows reviewers at a medium-sized checker (20–80, mid 40)
      instead of a "×" multiplier, and its hint gives the small and large numbers. The URL still
      stores the multiplier (`e`), so old links keep working.
    - F-062: the price slider is now "Yearly software spend, per reviewer", since it covers the
      whole suite.
    - F-063: the share slider is now "3-year share of the two biggest industries", and its hint
      names them.
    - F-060: a "Reset to starting guesses" button shows once any slider or preset is changed.
    - The hints take the spare height, so the three values line up.
  - **F-064:** "Seamflow's industries" now says it is the 4 industries here that Seamflow lists,
    all but other regulated products.
  - **F-065:** the pain chart's rows read "Scarce (≤5 checkers)", "In between" and "Crowded (20+
    checkers)", with a how-to-read line under the chart.
  - **F-066:** Method §5 explains each factor as a question, with weights as percentages and a
    worked example: the top-ranked checker's points. §6 is four plain steps with a worked medium
    checker (40 × €6k = €240k) and the total reviewer count; the formulas moved to one small line
    at the end.
- **D-54: Market polish (builder feedback F-068 to F-071, 2026-12-03).**
  - **F-068:** the four Market boxes use a smaller number size (`.t-stat-compact`, at most
    52/64/80 px against 64/88/112 px). The Overview's key numbers are unchanged.
  - **F-069:** the reviewers slider hint gives the size bands (small 1–5, medium 6–14, large 15+
    product types) and says the slider sets the medium guess, with small and large moving in step.
  - **F-070:** the pain chart's x-axis reads "Number of approved checkers for the product type".
  - **F-071:** the three chart cells share four rows through CSS subgrid (title and takeaway,
    chart, note, source and button), so the charts and Download PNG buttons line up.

- **D-55: final check, consistency and phones (2026-12-03).** The builder asked for a full pass, so
  that earlier feedback holds on every page and the site works on a phone. Checked at 375 px and
  1440 px: no sideways scroll, no text under 11 px, no console errors.
  - **One vocabulary (F-028):** the site says "Scarce" and "Crowded" everywhere: tags on Checkers
    and Bottlenecks, the Bottlenecks title ("Two kinds of bottleneck") and intro, the glossary, the
    chart title and the score factor ("Bottleneck exposure", "N of M product types scarce or
    crowded"). Capacity and competition pain stay only in Method §4 ("Scarce and crowded
    thresholds") as Seamflow's own terms. The open questions now say "yearly software spend per
    reviewer" and "reviewers" (D-53), not "price per expert".
  - **Phones:**
    - The Overview drops its empty strip and tall number boxes.
    - Checker and target rows show country and type, or industry and country, side by side.
    - Market, Bottlenecks and group-panel names wrap instead of being cut off.
    - Method tables move their question and "why" columns under the row name.
    - About stacks label over value.
    - The heatmap's group column is narrower.
    - The pain chart's axis reads "Approved checkers per product type", so it fits.
  - **Two real phone bugs fixed:**
    - The group panel opened off-screen, because an ancestor's transform captured
      `position: fixed`. It now renders into `<body>` and sits above the nav.
    - The menu's header row and Download CSV button shrank to their content (auto margins in a
      flex column).
  - **Tap targets:** the ⓘ button is 24 px, and the Method contents links, the logo, "See full
    method" and the panel's Close are taller.
  - **Smaller fixes:**
    - The Checkers eyebrow reads "All checkers".
    - SPEC's Method list matches the site: §4 renamed, §10 removed (D-52).
  - **Kept on purpose:**
    - The footer's "Built in 3 days with Claude Code" line, which SPEC requires.
    - The "Most crowded" card text, liked by the builder in F-016.
    - Official names with " - ", verbatim from the registers.
- **D-56: Vercel Web Analytics (builder request, 2026-12-03).**
  - **What changed:** the builder asked for Vercel Web Analytics, so SPEC §0.2's "no analytics" rule
    now has one named exception.
  - **How it runs:**
    - `@vercel/analytics` `inject()` is called in `web/src/main.tsx`.
    - It runs only in the production build, on a host that is not localhost, and not under
      automation (`navigator.webdriver`). Local runs, e2e tests and screenshots load nothing and
      send nothing.
    - It loads `/_vercel/insights/script.js` from the site's own domain and counts page views,
      including the pushState page changes.
  - **What still holds:**
    - Vercel Web Analytics sets no cookies and stores no personal data, so the "no cookies, no
      personal data" rule stands.
    - No keys, no env vars, no server code: still a static site.
  - **Builder step:** turn on Web Analytics for the project in the Vercel dashboard (Analytics tab
    → Enable). Without that, the script path 404s and nothing is counted.
- **D-57: in-site feedback tool removed before hosting (builder request, 2026-12-03).**
  - **What was removed:** the Feedback/Notes overlay (`web/src/dev/Feedback.tsx`), its dev-server
    endpoint and store (`web/feedback/`), the `feedback:*` npm scripts and the CLAUDE.md workflow
    (D-41).
  - **Why it's safe:** the tool was dev-only, so the production build is unchanged.
  - **Where it went:** the builder wants the tool for future projects, so it is now its own repo,
    `~/Documents/Projects/feedback-agent`.
    - It installs to `~/.feedback-agent`, with the Claude Code skills `/feedback-install` and
      `/feedback-fix`.
    - It is rebuilt without React (plain JS in a shadow root), with a Vite plugin and a standalone
      endpoint for other stacks.
    - It keeps the same `notes.json` format.
  - **The notes:** all 71 notes are closed and stay in the git-ignored `feedback/` folder as a local
    record. They are never committed.
- **D-58: `vercel.json` moved into `web/` (first deploy, 2026-12-03).**
  - **What failed:** the first Vercel build stopped at `cd web: No such file or directory`. The Vercel
    project's Root Directory is `web`, so the commands already ran inside it.
  - **The fix:** Vercel's monorepo setup expects the config in the app's folder, with commands
    relative to it. So `web/vercel.json` now has `npm ci`, `npm run build` and output `dist`, and
    the headers and rewrites are unchanged.
  - **Checked:** a fresh clone builds from `web/` alone, because the data is committed in
    `web/public/data`.
  - **Vercel settings:** Root Directory `web`, with no install, build or output overrides.
