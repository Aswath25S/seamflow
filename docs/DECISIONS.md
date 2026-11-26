# Decisions, gaps and open questions

Every assumption, change, skipped item or source problem goes here (SPEC rule 8).
Items marked **NEEDS DECISION** change what the founders see or how data is collected;
work continues on the most conservative option until the builder decides (SPEC rule 10).

---

## M0 — Research + scaffold (2026-11-25)

### Needs decision

**D-01 · NEEDS DECISION · How to collect NANDO data.**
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
