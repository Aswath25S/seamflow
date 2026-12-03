# TIC Market Map — Build Specification (v3)

> **How to use this file**
> 1. Create an empty repo called `tic-market-map` and save this file at its root as `SPEC.md`.
> 2. Save the 5 design screenshots into `docs/design-reference/` with these names:
>    - `01-values-cards.png`: "Core 4 principles" with photo cards
>    - `02-open-roles-list.png`: "Open roles", with black category bars and list rows
>    - `03-terms-toc.png`: "Terms of Service", with a grey table-of-contents box
>    - `04-outcomes-stats.png`: "Measurable impact on operations", a black stat strip
>    - `05-how-we-work.png`: "Implementation that adapts to you", with dark panels and connector lines
> 3. Open Claude Code in the repo and paste the prompt in section 16.
>
> Builder: Aswath Suresh. Purpose: job-application demo for the **Special Projects** role at Seamflow (seamflow.com). Build time: 2–3 days. Extra spend: **$0**.

---

## 0. Rules for the coding agent (read first, follow always)

1. **Work in milestones** (section 15). Finish one, run its checks, show the results, commit, then stop and wait for the next prompt.
2. **$0 and no AI in the product.**
   - The data pipeline is plain Python.
   - The website is fully static: HTML/CSS/JS plus JSON files.
   - No server, API routes, keys, cookies or environment variables on the host.
   - One exception, added by the builder: Vercel Web Analytics (page views only, cookieless, no personal data; D-56).
   - No paid APIs anywhere.
3. **Never invent data.**
   - Every count on the site traces to a pipeline output with a source URL and a snapshot date.
   - Every estimate (size, price, market value) is labelled **Estimate** and comes only from `data/seed/assumptions.yaml`.
   - Unknown values show as "—" and are logged.
4. **Respect websites.**
   - Obey `robots.txt` and site terms.
   - Wait at least 1 second between requests to the same host, and send a User-Agent that identifies the scraper.
   - Cache every response in `data/raw/` (gitignored) and stop on 403/429.
   - If a source can't be collected politely, record that in `docs/DECISIONS.md` and fall back to the builder entering the data by hand from that source.
5. **No personal data.** Store and show organisation names, official ID numbers, countries and links only. Never store or display names, emails or phone numbers of individuals, even if a source lists them.
6. **This is an unofficial, independent demo.**
   - Do **not** use Seamflow's logo, wordmark, photographs, illustrations or copy. The design is *inspired by* the screenshots' layout system (section 9), not a clone.
   - Our wordmark is plain text: `TIC MARKET MAP`.
   - Never state or imply that any organisation is a Seamflow customer. None are public. People interviewed on Seamflow's blog, and their employers, are **not** customers.
   - Footer and About must include: *"Independent analysis by Aswath Suresh, built for his Special Projects application at Seamflow. Not affiliated with or endorsed by Seamflow. Built from public data; estimates are labelled."*
7. **Simple, boring, working code.** Small modules, type hints / TypeScript types, and unit tests for parsing, mapping, grouping, scoring and the market model.
8. **Write down decisions and gaps.** Every assumption, change, skipped item or source problem goes in `docs/DECISIONS.md`. Anything unresolved also goes into the site's **Open questions** section.
9. **One-off snapshot.** Run the pipeline once, commit the data, deploy the static site. No cron jobs or schedulers.
10. **Ask instead of guessing** when a choice would change what the founders see (e.g. a mapping that is genuinely ambiguous). Put the question in `docs/DECISIONS.md` and continue with the most conservative option.

---

## 1. What we are building

A single, very intuitive web page that maps **every testing, inspection and certification (TIC) organisation Seamflow could sell to**. It is organised the way Seamflow describes its own market: **industry first**.

```
Industry           e.g. Medical devices
  └─ Product type    e.g. Implants, lab tests, medical software
       └─ Checker     e.g. an organisation officially approved to certify implants
            └─ Parent group   e.g. TÜV SÜD, DEKRA, BSI, SGS, Bureau Veritas
```

The page answers four founder questions:

1. **How big is the market, by industry?** An adjustable market-size model with transparent assumptions.
2. **Where is the pain?** It comes in two kinds:
   - **Capacity pain:** product types with very few approved checkers, which means long queues.
   - **Competition pain:** product types with many checkers chasing the same manufacturers. Seamflow's blog argues that turnaround and transparency decide renewals there.
3. **Which group-wide "platform deals" are biggest?** These are groups present across many industries and countries. Seamflow's blog says large groups are standardising platforms across geographies.
4. **Who do we call first, and what do we ask?** A ranked target list, with reasons and first-call questions.

### The single most important requirement
The founders receive **one link and nothing else**. Within **2 minutes**, on a phone or laptop, with no help, they must:
- understand what the page is,
- see the four answers above, and
- be able to open any industry and reach any checker in **three clicks or fewer**.

### Audience
Seamflow's CEO (Konstantin Klingler), co-founder (Yusufhan Kircova) and Chief of Staff. Busy, numerate and sceptical, often reading on a phone.

### Glossary (use these words on the page; each gets a tooltip)
| Term | Plain meaning shown to the reader |
|---|---|
| Checker | An organisation that tests, inspects or certifies products or companies |
| Notified body | A checker officially approved by an EU government to certify products under an EU product law |
| Accreditation | Official recognition that a checker is competent to issue certificates (e.g. ISO certificates) |
| Product type | A family of products a checker is approved for (e.g. implants, lifts, pressure equipment) |
| Parent group | The company that owns one or more checkers |
| Legally required | Products can't be sold without this certificate |
| Voluntary | Certification chosen by the company (e.g. ISO 9001), not required by product law |
| Capacity pain | Few approved checkers, so queues are long |
| Competition pain | Many checkers competing for the same manufacturers |
| Platform deal | One agreement covering all of a group's checkers |
| Estimate | A number built from labelled assumptions, not a published fact |

---

## 2. Context about Seamflow (for copy; keep the sources)

### 2.1 Company facts
- **Who they are:** a London AI software company for the TIC industry, founded in 2024. They raised a $4.5M seed round (Feb 2026), co-led by Northzone and Initialized Capital. Source: https://www.seamflow.com/blog/seamflow-raises-45m-seed-round
- **What they sell:**
  - a notified body suite (intake → client portal → pre-checks → technical review → decision → audit trail);
  - scheduling agents, technical file review, report writing and quoting.
  - Final decisions stay with human reviewers.
  - Source: https://www.seamflow.com/
- **Claimed outcomes (their site):** 51.2% less time per technical assessment, 25.7% higher assessment throughput per team and 20.4% higher internal auditor utilisation, each measured against the customer's own baseline. These may be quoted with attribution and are never recalculated.
- **Industries Seamflow lists:**
  - medical devices (MDR, IVDR, ISO 13485);
  - machinery; aerospace & defence; automotive; energy; electrical & electronics; food & beverage;
  - management system standards (ISO 9001, ISO 27001, ISO 45001).
  - Source: https://www.seamflow.com/
- **Not public:** revenue, prices, customers. Never guess them.

### 2.2 What Seamflow's blog says (all 11 posts read Nov 2026) and how this product uses it
| Blog insight | Source post (seamflow.com/blog/…) | Used for |
|---|---|---|
| Customer types: manufacturers choosing notified bodies, large TIC groups, smaller specialist providers, accredited organisations | `ai-competitive-landscape-tic-five-years` | `checker_type`: global group / regional / specialist |
| Large groups are standardising platforms across geographies; specialists win on domain depth; manual processes at scale are most exposed | same | **Platform deals** section; platform-reach score factor |
| Manufacturers expect progress tracking and audit-ready records; providers without them lose renewals | same, and `how-ai-changing-tic-customer-expectations` | **Competition pain** |
| Reviewer capacity is scarce while demand rises; medical-device approvals can exceed a year | `what-excites-and-worries-tic-leaders-about-ai`, `seamflow-raises-45m-seed-round` | **Capacity pain** |
| Worries: accountability, traceability, rigour, added work, poor execution; "trust is the product" | `what-excites-and-worries-tic-leaders-about-ai` | Copy tone; legally-required flag; never imply AI replaces experts |
| Adoption succeeds with executive sponsorship, structured data, ops + IT together, reviewers involved early, and one bounded pilot first; many organisations are stuck in "permanent pilot mode" | `what-separates-successful-ai-adoption-in-tic`, `leadership-mindset-ai-transformation-tic` | **First-call questions** |
| Efficiency alone doesn't differentiate; client experience and service/pricing models change | `ai-efficiency-vs-service-delivery-in-tic` | Competition-pain copy |
| Seamflow joined the UK AI Assurance Stakeholder Consortium's Industry Advisory Group (DSIT / BCS / techUK) | `seamflow-joins-uk-ai-assurance-consortium` | UK lens; "Emerging: AI assurance" item |
| Interviews with senior leaders in industrial product certification (oil & gas, renewables, manufacturing, infrastructure), global industrial-safety equipment certification, and connectivity/products and health & nutrition divisions | `interviews/*` | Sub-sector names only. **Not** evidence of customers. |
| None of the 11 posts contains quantitative data | all | **Charts Seamflow could publish** section |

---

## 3. Industries, sources and depth

Depth is honest about what fits in 3 days. Every industry shows a depth badge: `FULL DETAIL`, `COUNT ONLY` or `NEXT STEP`.
> **Changed 2026-11-28 by the builder (DECISIONS D-45):** the site shows only industries with data. COUNT ONLY industries without an entered count and NEXT STEP industries are left out; Method names them in one line under limits.

| id | Industry (UI name) | Sub-sectors (tooltip) | Checkers come from | Legally required? | Depth |
|---|---|---|---|---|---|
| `medical` | Medical devices | Devices, lab tests (IVD), medical software | NANDO: Regulation (EU) 2017/745 (MDR), Regulation (EU) 2017/746 (IVDR) | Yes | FULL DETAIL |
| `machinery` | Machinery & industrial safety | Machine safety, lifts, cableways, outdoor equipment | NANDO: Machinery Directive 2006/42/EC and/or Machinery Regulation (EU) 2023/1230, Lifts 2014/33/EU, Cableways (EU) 2016/424, Outdoor noise 2000/14/EC | Yes | FULL DETAIL |
| `electrical` | Electrical, electronics & connectivity | Wireless/connected devices, EMC, equipment for explosive atmospheres | NANDO: Radio Equipment 2014/53/EU, EMC 2014/30/EU, ATEX 2014/34/EU | Yes | FULL DETAIL |
| `energy` | Energy & infrastructure | Pressure equipment (oil & gas, power), gas appliances, transportable pressure equipment | NANDO: Pressure Equipment 2014/68/EU, Simple Pressure Vessels 2014/29/EU, Gas Appliances (EU) 2016/426, Transportable Pressure Equipment 2010/35/EU | Yes | FULL DETAIL |
| `other_regulated` | Other regulated products *(beyond Seamflow's listed industries; shown as upside)* | PPE, toys, measuring instruments, marine, recreational craft | NANDO: PPE (EU) 2016/425, Toys 2009/48/EC, Measuring Instruments 2014/32/EU, Marine Equipment 2014/90/EU, Recreational Craft 2013/53/EU | Yes | FULL DETAIL if time, else COUNT ONLY |
| `management_systems` | Management systems | ISO 9001 quality, ISO 27001 information security, ISO 45001 workplace safety | National accreditation bodies: UKAS (UK) first; DAkkS (DE) and COFRAC (FR) if time | No (voluntary) | COUNT ONLY |
| `food` | Food, health & nutrition | Food-safety certification (e.g. ISO 22000 / FSSC 22000) | Same accreditation bodies | Mostly voluntary | COUNT ONLY |
| `automotive` | Automotive | Vehicle type approval | Lists of approved type-approval technical services (per country) | Yes | NEXT STEP |
| `aerospace` | Aerospace & defence | Aerospace quality certification | Aerospace quality-certification registers | Mixed | NEXT STEP |
| `ai_assurance` | Emerging: AI assurance | Checking AI systems are safe and work as claimed | Narrative only: UK AI assurance consortium and EU rules on conformity assessment for AI systems. **No counts unless an official list exists; verify any dates.** | Emerging | NEXT STEP |

**Verify before coding (milestone M0 research):**
- the exact legislation names and codes as NANDO shows them (NANDO is now part of the EU *Single Market Compliance Space*);
- how each body's scope/product list is displayed;
- whether an export exists;
- what `robots.txt` allows.

Expect roughly **51 MDR** and **19 IVDR** notified bodies (EU Council document, Dec 2025). The pipeline count is the truth; explain any difference in DECISIONS.

**Management systems tooltip:** "Not an industry: ISO certificates are issued to companies in every industry."

**UK lens (optional):** if time allows, add the UK government's register of UK approved / conformity assessment bodies (UKCA scheme) for the same industries. Verify the current official source first. Mark each checker `uk_approved: true | false | "unknown"`.

---

## 4. Tech stack

**Pipeline**
- Python 3.11+, managed with `uv`.
- Libraries: `httpx`, `selectolax` or `beautifulsoup4`, `pandas` or `polars`, `pydantic` v2, `pyyaml`, `rapidfuzz`, `typer` (CLI), `tenacity` (retries), `pytest`.

**Web**
- Vite + React 18 + TypeScript + Tailwind CSS.
- ECharts via `echarts-for-react`, for the overview treemap and the heatmap only. Everything else is plain HTML/CSS, which matches the design better.
- Routing: none. One page with anchors; state lives in URL query params.
  - **Changed 2026-11-27/28 by the builder (DECISIONS D-42, D-43):** seven pages (Overview, Checkers, Pain, Targets, Market, Method, About), static, with no router library; state still lives in URL query params.

**Fonts** (self-hosted with `@fontsource`, no Google Fonts requests)
- Display/body: **Geist Sans**, or **Inter Tight** as fallback.
- Mono: **Geist Mono**, or **JetBrains Mono** as fallback.
- Both are free, open-licence and close to the screenshots' geometric grotesk.

**Testing:** `vitest` (logic) and `playwright` (smoke test, mobile + desktop screenshots).

**Hosting:** Vercel or Netlify free tier, serving `web/dist/`. No env vars or serverless functions.

### Repository layout
```
tic-market-map/
  SPEC.md
  CLAUDE.md                     # one line: "Follow SPEC.md. Work milestone by milestone."
  .env.example
  docs/
    DECISIONS.md
    design-reference/01..05.png
    screenshots/                # playwright output for review
  pipeline/
    pyproject.toml
    tic/
      cli.py
      config.py
      http.py                   # polite cached fetcher (robots, rate limit, cache)
      sources/nando.py
      sources/accreditation.py
      sources/uk_register.py    # optional
      transform/industries.py
      transform/product_types.py
      transform/groups.py
      transform/size.py
      model/pain.py
      model/score.py
      model/questions.py
      model/market.py
      model/charts.py
      export.py
      checks.py
    tests/
  data/
    seed/
      industry_map.yaml
      product_type_map.yaml
      parent_groups.csv
      size_overrides.csv
      first_call_questions.yaml
      assumptions.yaml
      findings.yaml             # hero finding cards, written by the builder from the data
      open_questions.yaml
      seamflow_context.yaml     # blog posts used, with URLs and access dates
    raw/                        # gitignored cache
  web/
    index.html
    src/
      main.tsx  App.tsx
      types.ts                  # mirrors section 5 exactly
      lib/url.ts  lib/format.ts  lib/market.ts  lib/search.ts
      components/…              # section 10
      sections/…                # section 11
      content/about.json
      styles/tokens.css
    public/data/*.json  public/data/tic_market_map.csv
```

---

## 5. Data model (JSON files the site reads)

The pipeline writes these files to `web/public/data/`. `web/src/types.ts` must mirror them exactly.

```ts
type Depth = "full" | "count" | "next";
type LegalStatus = "yes" | "no" | "mixed" | "emerging";
type CheckerType = "global_group" | "regional" | "specialist";
type SizeBand = "S" | "M" | "L" | "XL" | "unknown";
type PainType = "capacity" | "competition" | "none";
type Range = { low: number; mid: number; high: number };

interface Source { label: string; url: string; accessed: string /* YYYY-MM-DD */; }

interface Industry {
  id: string; name: string; plainDescription: string; subSectors: string[];
  depth: Depth; legallyRequired: LegalStatus;
  nCheckers: number | null; nGroups: number | null; nProductTypes: number | null;
  marketEstimateEur: Range | null;          // null for "next" depth
  upcomingRules: { date: string; text: string; sourceUrl: string; verified: boolean }[];
  sources: Source[];
}

interface ProductType {
  id: string; industryId: string; name: string;      // plain English
  legalBasis: string;                                // e.g. "MDR"
  nCheckers: number; painType: PainType; sourceCodes: string[];
}

interface Checker {
  id: string; name: string; nbNumber: string | null; country: string; // ISO-2
  industryIds: string[]; productTypeIds: string[];
  parentGroupId: string; checkerType: CheckerType;
  legallyRequired: boolean; ukApproved: boolean | "unknown";
  sizeBand: SizeBand; sizeBasis: "manual" | "scope_breadth";
  targetScore: number;                               // 0–100
  scoreBreakdown: { factor: string; value: number; weight: number; note: string }[];
  scoreReasons: string[];                            // 2–3 plain sentences
  firstCallQuestions: string[];                      // 2–3
  sourceUrl: string;                                 // official record
}

interface Group {
  id: string; name: string; checkerType: CheckerType;
  nCheckers: number; industryIds: string[]; countries: string[]; nProductTypes: number;
  sizeBand: SizeBand; platformDealEur: Range;
}

interface Meta {
  snapshotDate: string; buildCostUsd: 0;
  counts: { industries: number; productTypes: number; checkers: number; groups: number };
  sources: Source[]; seamflowPosts: Source[];
}
```

**Other files**
- `assumptions.json`: a copy of `assumptions.yaml`.
- `findings.json`: four hero cards, each with `{eyebrow, headline, body, deepLink}`.
- `charts.json`: data for the 3 publishable charts.
- `open_questions.json`: each item is `{question, whyItMatters, whatWouldSettleIt}`.
- `tic_market_map.csv`: one row per checker × product type, with every checker field flattened.

**Size budget:** all JSON combined < 1.5 MB, gzipped < 300 KB.

---

## 6. Pipeline

### 6.1 Commands
```
tic fetch nando            # all legislations in section 3, cached
tic fetch accreditation    # UKAS first; --country de|fr optional
tic fetch uk               # optional UK lens
tic build                  # transforms + models
tic export                 # JSON + CSV into web/public/data
tic check                  # prints counts + runs section 15 data checks
tic all                    # everything above, resumable
```

### 6.2 Polite fetcher (`http.py`)
- Read and obey `robots.txt` per host.
- Wait ≥ 1 s between requests per host; time out after 15 s.
- Retry on 5xx (tenacity, max 3); stop on 403/429.
- User-Agent: `TICMarketMapBot/1.0 (+contact: {BUILDER_EMAIL})`.
- Cache to `data/raw/{host}/{sha1(url)}.html`. A cached URL is never refetched unless `--refresh` is passed.

### 6.3 Transforms
1. **Industries:** `industry_map.yaml` maps each legislation → `industry_id` + sub-sector.
2. **Product types:** `product_type_map.yaml` maps NANDO scope/product codes → plain-English product types, with **at most 12 per industry**.
   - For MDR/IVDR, use the official scope code families (e.g. active implantable devices, non-active devices, IVD tests, software) and translate them into plain English.
   - Log unmapped codes to DECISIONS and show their count in Method.
3. **Parent groups:** `parent_groups.csv` holds `name_pattern, parent_group, checker_type`. Apply in this order:
   - exact pattern;
   - fuzzy match (`rapidfuzz token_set_ratio ≥ 90`);
   - otherwise the checker becomes its own group.
   - The builder reviews **every** multi-entity group by hand.
4. **Checker type:**
   - `global_group` = group present in ≥ 5 countries, or listed as a multinational TIC group in the seed;
   - `regional` = 2–4 countries;
   - `specialist` = 1 country **and** 1 industry.
   - Seed overrides always win.
5. **Size band:**
   - from `size_overrides.csv` (top ~30 groups; the builder fills it from public company pages and annual reports; **no LinkedIn scraping**);
   - otherwise from scope breadth: number of product types ≥ 15 → L, 6–14 → M, ≤ 5 → S;
   - else `unknown`.
   - Record `sizeBasis`.

### 6.4 Two kinds of pain (`pain.py`)
Applies to FULL DETAIL product types only. Thresholds live in `assumptions.yaml`.

- **Capacity:** `nCheckers ≤ capacity_pain_max_checkers` (default 5).
  Copy: *"Few approved checkers usually means long queues: the checkers that exist are stretched, and every hour of expert time saved goes straight to the backlog."*
- **Competition:** `nCheckers ≥ competition_pain_min_checkers` (default 20).
  Copy: *"Many checkers compete for the same manufacturers. Seamflow's own analysis argues turnaround, progress visibility and audit-ready records decide who keeps the client."*
- **Otherwise:** `none`.

### 6.5 Target score (`score.py`, 0–100)
Weights live in `assumptions.yaml`. Every factor is stored in `scoreBreakdown`.

| factor | rule | default weight |
|---|---|---|
| Industry fit | medical 100; other FULL DETAIL industries 70; COUNT ONLY 40 | 0.25 |
| Size | XL 100 / L 80 / M 55 / S 30 / unknown 45 | 0.20 |
| Pain exposure | share of the checker's product types with capacity **or** competition pain × 100 | 0.20 |
| Platform reach | parent group: `min(100, 20 + 20×(industries−1) + 10×(countries−1))` | 0.20 |
| Proximity | GB 100 / DE, FR, NL, IE 80 / rest of EU-EEA 60 / other 40 (London team, in-person sales) | 0.15 |

- **Reasons:** generate 2–3 plain sentences from the top-contributing factors, e.g. *"Approved for 3 of the 5 tightest medical product types."*
- **Copy:** *"A starting point for prioritising, not a verdict. Seamflow's pipeline data would sharpen it in minutes."*

### 6.6 First-call questions (`questions.py`)
> Removed by the builder: not on the site (F-039) nor in the CSV or data (F-058). DECISIONS D-50, D-52.

`first_call_questions.yaml` maps conditions to questions. Show up to 3 per target: always the first two, then the first matching conditional.

| condition | question |
|---|---|
| always | "Which workflow would you pilot first: intake and completeness checks, technical review, or reporting?" |
| always | "Who would sponsor this, and which number would they judge it on: cycle time, backlog, or reviewer hours?" |
| capacity pain | "How long is your current queue for {product_type}, and what limits it: reviewers, auditors, or client back-and-forth?" |
| competition pain | "When you win or lose a renewal, how much is turnaround and visibility versus price?" |
| global_group | "Are you standardising one platform across countries, and who owns that decision?" |
| legally required | "Where must human sign-off stay, and how do you evidence it to your designating authority?" |

Footnote on the page: *"Adapted from Seamflow's posts on what separates successful AI adoption"*, linking both posts.

### 6.7 Market size (`market.py`; mirrored in `web/src/lib/market.ts` for the sliders)

```
industry_value = Σ over checkers in industry ( experts_per_checker[size_band] ) × price_per_expert_per_year
total          = Σ industries with depth ∈ {full, count}
core           = Σ industries Seamflow lists (all except other_regulated, ai_assurance)
upside         = other_regulated   (ai_assurance: narrative only, never a number)
slice_3yr      = (top two industries by value) × realistic_share_3yr
platform_deal  = Σ over a group's checkers ( experts_per_checker[size_band] ) × price
```

- Every output is a **Range** (low/mid/high), and the UI never shows a single number without its range.
- Python and TypeScript must produce identical results. A test compares them on the real data.

### 6.8 `assumptions.yaml` (starter; the builder edits values and rationales)
```yaml
capacity_pain_max_checkers: 5
competition_pain_min_checkers: 20
experts_per_checker:         # qualified reviewers/auditors on the relevant scope
  S:  {low: 5,   mid: 10,  high: 20}
  M:  {low: 20,  mid: 40,  high: 70}
  L:  {low: 70,  mid: 120, high: 200}
  XL: {low: 200, mid: 350, high: 600}
  unknown: {low: 5, mid: 15, high: 40}
price_per_expert_per_year_eur: {low: 3000, mid: 6000, high: 12000}
realistic_share_3yr: {low: 0.05, mid: 0.10, high: 0.20}
score_weights: {industry_fit: 0.25, size: 0.20, pain: 0.20, platform_reach: 0.20, proximity: 0.15}
rationale:
  experts_per_checker: "Assumption. Replace with real reviewer counts per scope."
  price_per_expert_per_year_eur: "Assumption. Seamflow's prices are not public."   # wording updated, D-52
  realistic_share_3yr: "Assumption for a seed-stage company selling to a concentrated market."
```

### 6.9 Charts Seamflow could publish (`charts.py`)
1. **Approved checkers per industry** (horizontal bar).
2. **Capacity vs competition pain by product type** (strip/dot plot: x = number of checkers, coloured by pain type).
3. **How concentrated the market is:** the top 10 groups' share of all checker entities (bar plus a cumulative line).

Each chart has a title, one-line takeaway, source and snapshot date.

---

## 7. Copy deck (drafts; the builder edits in `findings.yaml`)

- **Eyebrow:** `INDEPENDENT ANALYSIS · DATA SNAPSHOT {date}`
- **H1:** "Every certifier Seamflow could sell to. **By industry, product and group.**" (No dash: feedback F-042, DECISIONS D-52.) The bold phrase is rendered in the accent colour, like "adapts to you" in reference 05.
- **Sub:** "A map of the organisations approved to test, inspect and certify products in Europe, built from official public registers, with the numbers behind where to sell next."
- **Buttons:** `EXPLORE THE MAP` (black) and `HOW THIS WAS BUILT` (outline).
- **Stat strip** (reference 04, black): five cells, numbered 01–05:
  1. approved checkers
  2. product types
  3. parent groups
  4. industries covered
  5. market estimate (mid, with the range underneath and an ESTIMATE tag)

  Each cell has a title and a one-sentence description, with its key phrase in white.
- **Four finding cards:**
  - biggest industry
  - tightest bottleneck (capacity)
  - most crowded product type (competition)
  - biggest platform deal

  Each has a deep link into the page.
- **Footer line:** "Built in 3 days with Claude Code · $0 spend · public data only".

**Tone:** short, plain, confident sentences. Lead with outcomes ("14 product types have 5 or fewer approved checkers"). Use Seamflow's vocabulary honestly: capacity, traceability, rigour, human accountability. **Never** say or imply that AI replaces experts or makes certification decisions. Never claim completeness: write "found in NANDO on {date}". No negative language about any checker.

---

## 8. Page structure (one scrolling page)

> **Changed 2026-11-27/28 by the builder (DECISIONS D-42, D-43):** the sections below are now spread over seven pages, each opening with a page headline. Section content is unchanged.

| # | Section (anchor) | Background | Design pattern (section 9) |
|---|---|---|---|
| 0 | Top nav | white, sticky | Nav (ref 02) |
| 1 | Hero `#top` | white with hairline grid | Hero + eyebrow (ref 01) |
| 2 | Key numbers `#numbers` | **black** | Stat strip (ref 04) |
| 3 | How to read this `#how` | **black** | Connected panels (ref 05) |
| 4 | Explorer `#explore` | white | Category bars + list rows (ref 02) |
| 5 | Where the pain is `#pain` | **black** | Two-column stat panels (ref 04/05) |
| 6 | Platform deals `#groups` | white | Hairline grid heatmap |
| 7 | Who to call first `#targets` | white | List rows + expandable dark detail card (ref 02 + 05) |
| 8 | Market size, your way `#market` | **black** | Stat strip with sliders (ref 04) |
| 9 | Charts Seamflow could publish `#charts` | white | 3-cell hairline grid |
| 10 | Method, sources & limits `#method` | white | Grey TOC box + long-form (ref 03) |
| 11 | Open questions `#questions` | white | List rows (ref 02) |
| 12 | About + footer `#about` | white | Hairline grid, small type |

The white and black sections alternate. This mirrors the reference site's rhythm and keeps a long page from feeling monotonous.

---

## 9. Design system (taken from the 5 reference screenshots)

Look at `docs/design-reference/*.png` before building any component. The aim is a page that feels like it belongs next to the reference site (same grid, rhythm, type scale, square buttons, black/white alternation, periwinkle accent) **without** copying its logo, photos, illustrations or text.

### 9.1 Observed patterns (what to reproduce)
- **Hairline grid:** thin 1 px light-grey rules divide the page into columns and rows. There are visible vertical rules in the hero (ref 01) and full-width horizontal rules between sections. Content sits inside the grid cells.
- **Eyebrow labels:** small UPPERCASE, wide letter-spacing, grey ("OUR VALUES", "OUTCOMES", "HOW WE WORK"), placed above every section headline.
- **Huge headlines:** very large, tight tracking, near-black navy on white and white on black. Sentence case, with occasionally a phrase in the periwinkle accent (ref 05).
- **Square everything:** buttons, cards, chips and inputs have **0 radius**.
- **Buttons (ref 02 nav):** primary is a black fill with white UPPERCASE tracked text; secondary is a white fill with a 1 px black border; they sit side by side joined at the edge. The primary has a 4 px accent-blue bar on its right edge.
- **Category bars (ref 02):** a full-width black bar with a small accent-blue vertical tick, an UPPERCASE white tracked label on the left, and an accent-blue UPPERCASE count on the right ("5 ROLES").
- **List rows (ref 02):** large regular-weight title on the left; UPPERCASE tracked grey meta on the right ("LONDON · ON-SITE · FULL-TIME"); a "View role ↗" link at the far right. Rows are separated by hairlines inside a bordered container. On hover the title turns accent-blue and the arrow darkens.
- **Stat strip (ref 04):** black background with cells divided by thin dark-grey rules. Alternate cells are a hair lighter. Each cell holds:
  - a small grey index number (01, 02, 03);
  - a **huge** white number with a small grey unit (%);
  - a white title;
  - grey body text whose key phrase is in white.
- **Connected panels (ref 05):** black background with 4 equal columns separated by vertical rules. Each column holds a dark UI-style card (thin borders, monospace text, small status tags such as `LIVE`, `READY`, `NOW`), with a numbered title below ("01 Integrate with Existing Systems"). Thin curved connector lines run between cards, with short accent-blue dashes on them.
- **Code card (ref 05):** monospace text on near-black, thin border, a few grey placeholder bars above and below.
- **Status rows (ref 05 right card):** stacked bordered rows, each with a label on the left and a tiny UPPERCASE tag on the right. The active row has an accent-blue border.
- **TOC box (ref 03):** light-grey fill, 1 px border, an "TABLE OF CONTENTS" UPPERCASE label, then a numbered list of links.
- **Image cards (ref 01):** do **not** reuse the photos. Where a visual card is needed, use an abstract CSS gradient tile (blurred blue/teal/sand blobs plus a subtle grain overlay) with a white label bottom-left. Use these sparingly, at most in the finding cards.

### 9.2 Tokens (`web/src/styles/tokens.css` + Tailwind theme)
```css
:root{
  /* light */
  --bg:#FFFFFF;
  --ink:#111827;          /* headings: near-black navy */
  --ink-2:#374151;        /* body */
  --muted:#6B7280;        /* eyebrows, meta */
  --line:#E5E7EB;         /* hairlines */
  --surface:#F7F8FA;      /* TOC box, subtle fills */
  /* dark */
  --dark:#000000;
  --dark-2:#0A0A0A;       /* alternate stat cell */
  --dark-card:#111111;    /* UI cards on black */
  --dark-line:#262626;    /* rules on black */
  --dark-muted:#8B8F98;   /* body on black */
  /* accent (periwinkle) */
  --accent:#8FA8F5;       /* large text, ticks, counts, bars ON BLACK or as large display text */
  --accent-strong:#3E5FD9;/* small accent text ON WHITE (AA contrast) */
  --accent-soft:#EEF2FE;  /* chip background on white */
  /* status (sparingly, for pain chips) */
  --capacity:#C2410C;  --capacity-soft:#FFF1E8;
  --competition:#3E5FD9; --competition-soft:#EEF2FE;
  /* layout */
  --radius:0px;
  --maxw:1440px;
  --gutter:clamp(20px,4vw,56px);
}
```
- **Contrast:** `--accent` on white fails AA for small text. Use `--accent-strong` there. `--accent` is fine on black and for display-size text.
- **Theme:** light page with black sections; no dark-mode toggle.

### 9.3 Typography
| Role | Font | Size (desktop / mobile) | Weight | Tracking | Line-height |
|---|---|---|---|---|---|
| Display H1 | Geist Sans | 88 / 44 px | 500 | -0.035em | 1.02 |
| Section H2 | Geist Sans | 64 / 36 px | 500 | -0.03em | 1.05 |
| Stat number | Geist Sans | 112 / 64 px | 500 | -0.04em | 1 |
| Stat unit (%, €, M) | Geist Sans | 32 / 22 px | 400 | 0 | 1, colour muted |
| Card / row title | Geist Sans | 30 / 22 px | 400 | -0.01em | 1.2 |
| Body | Geist Sans | 18 / 16 px | 400 | 0 | 1.55 |
| Eyebrow / meta / buttons / tags | Geist Sans | 13–14 px | 500 | 0.14em, UPPERCASE | 1.2 |
| Code / UI cards | Geist Mono | 14 / 13 px | 400 | 0 | 1.6 |

### 9.4 Spacing and grid
- **Container:** `max-width: var(--maxw)` with `--gutter` side padding.
- **Grid:** 12 columns on desktop, 4 on mobile. Vertical hairlines are drawn with borders on grid cells, not background images.
- **Section padding:** 120 px top/bottom desktop, 72 px mobile.
- **Hairlines:** 1 px `--line` on white, 1 px `--dark-line` on black.
- **Rows:** list rows have 32 px vertical padding desktop, 20 px mobile.

### 9.5 Motion
- Timing is 150–250 ms ease-out for hovers. Connector lines in section 3 draw in once (stroke-dashoffset) when scrolled into view. Stat numbers count up once (600 ms).
- Everything respects `prefers-reduced-motion`, with no animation in that case.

### 9.6 Responsive
- Design mobile-first at 375 px, and check at 768, 1280 and 1440 px.
- **Stat strip:** cells stack vertically on mobile.
- **Connected panels:** stack vertically, with the connectors becoming short vertical lines.
- **List rows:** meta moves under the title.
- **Heatmap:** scrolls horizontally inside its own container, with a visible "scroll →" hint.

---

## 10. Components (`web/src/components/`)

| Component | Description | Reference |
|---|---|---|
| `Nav` | Sticky white bar with bottom hairline. Left: text wordmark `TIC MARKET MAP`. Centre: UPPERCASE tracked links (EXPLORE · PAIN · GROUPS · TARGETS · MARKET · METHOD). Right: outline `DOWNLOAD CSV` + black `ABOUT ME` joined buttons, with the accent bar on the black one. On mobile, a menu button opens a full-screen sheet. | 02 |
| `Eyebrow` | UPPERCASE tracked muted label. | 01, 04, 05 |
| `SectionHeader` | Eyebrow, H2 (optional accent phrase) and an optional right-aligned one-sentence answer in muted text, like ref 04's right-hand note. | 04 |
| `Button` | `variant: primary | secondary`; square; UPPERCASE; 52 px tall. | 02 |
| `StatStrip` / `StatCell` | Index, big number, unit, title, body with `<em>` highlighted in white, optional `ESTIMATE` tag and ⓘ. | 04 |
| `ConnectedPanels` | Up to 4 columns, each a `UiCard` plus a numbered title and a two-line description, joined by an SVG connector layer with accent dashes. | 05 |
| `UiCard` | Dark bordered card; variants `code` (mono lines), `status` (stacked rows with tags), `list` (lines + labels, like the "LIVE" card). | 05 |
| `Tag` | Tiny UPPERCASE bordered tag. Variants: default, accent, capacity, competition, estimate, depth (`FULL DETAIL` / `COUNT ONLY` / `NEXT STEP`), legal (`LEGALLY REQUIRED` / `VOLUNTARY`), type (`GLOBAL GROUP` / `REGIONAL` / `SPECIALIST`). | 05 |
| `CategoryBar` | Black bar with accent tick, label left and accent count right. Clickable, toggling its list (accordion) with `aria-expanded`. | 02 |
| `ListRow` | Title left; meta right (UPPERCASE · separated); action link `View checkers ↗`; hover turns the title accent; whole row is a button. | 02 |
| `Breadcrumb` | `ALL INDUSTRIES / MEDICAL DEVICES / IMPLANTS`, UPPERCASE tracked, each part clickable. | — |
| `SearchBox` | Square input with hairline border; searches checkers and groups (prefix + fuzzy); keyboard navigable results list. | — |
| `InfoTip` (ⓘ) | Tooltip on hover/focus, popover on tap. Shows what it is, the source link and the snapshot date. | — |
| `ScoreBar` | Number + thin bar (black fill on `--line` track). "Why this score?" opens the breakdown table. | — |
| `Heatmap` | Hairline grid; cell shade = accent at opacity scaled by number of checkers; row header = group name + type tag; right columns = countries and platform-deal range. | — |
| `Slider` | Square thumb, thin track; label + live value; Low/Mid/High preset buttons as joined square buttons. | — |
| `TocBox` | Grey bordered box with "TABLE OF CONTENTS" and a numbered link list. | 03 |
| `GradientTile` | Abstract blurred CSS gradient + grain; white label bottom-left. No photos. | 01 (style only) |
| `Footer` | Hairline grid of 3–4 columns: sources, method, about, disclaimer. Small type. | — |

**Accessibility (all components):**
- every interactive element is keyboard reachable, with a visible 2 px accent focus ring;
- accordions use `button` with `aria-expanded` / `aria-controls`;
- tooltips are reachable on focus;
- charts have text summaries;
- colour is never the only signal: pain chips carry text labels.

---

## 11. Sections in detail

### 1. Hero (`#top`, white, ref 01)
- **Layout:** a two-column hairline grid. The left 7 columns hold the eyebrow, H1, sub-text and buttons; the right 5 columns hold a small "In 2 minutes you'll see" list (4 items linking to sections 4–7), separated by hairlines.
- **Below:** the four finding cards in a 4-column grid (2×2 on tablet, stacked on mobile). Each card is a `GradientTile` header (short, 140 px) followed by:
  - an eyebrow (e.g. `TIGHTEST BOTTLENECK`);
  - a headline with the number;
  - one sentence;
  - a `SEE IT ↗` deep link.

### 2. Key numbers (`#numbers`, black, ref 04)
- `SectionHeader`:
  - eyebrow `THE MARKET AT A GLANCE`;
  - H2 "What the public registers show";
  - right note: "Counted from official registers on {date}. Estimates are labelled."
- **`StatStrip`:** the 5 cells from the copy deck, each with an ⓘ.

### 3. How to read this (`#how`, black, ref 05)
- `SectionHeader`: eyebrow `HOW TO READ THIS`, H2 "From industry to **the organisation to call**", with the bold phrase in accent.
- **`ConnectedPanels`, 4 columns:**
  - **01 Industry:** `UiCard code` showing a real record from the data, e.g.
    ```
    industry: "Medical devices"
      law: ["MDR", "IVDR"]
      checkers: 51
      depth: FULL DETAIL
    ```
  - **02 Product type:** `UiCard list` with 5–6 real product types for that industry and their checker counts. The tightest one has a `CAPACITY` tag.
  - **03 Checker:** `UiCard status` with three stacked rows: a checker name with `LEGALLY REQUIRED`, its parent group with `GLOBAL GROUP`, and its target score with `TOP 15` (accent border).
  - **04 Parent group:** `UiCard code` with group footprint: industries, countries, platform-deal range with `ESTIMATE`.
- Each column ends with a numbered title and a two-line plain explanation.
- **Badges legend:** one line under the panels explaining the three badge families (depth, legal, type).

### 4. Explorer (`#explore`, white, ref 02) — the heart of the page
- **`SectionHeader`:** eyebrow `EXPLORE`, H2 "Every industry, every product type, every checker". The right side holds the `SearchBox`.
- **Overview toggle:** above the list sit two joined square buttons, `LIST` (default) and `MAP`.
  - `MAP` shows an ECharts treemap of industries, sized by checkers or market estimate (second toggle).
  - Tiles use greys, with accent for the selected one. NEXT STEP industries are dashed outlines with no number.
- **`Breadcrumb`** shows the current position.
- **Level 1, industries:** one `CategoryBar` per industry, in this order: FULL DETAIL by checkers (desc), then COUNT ONLY, then NEXT STEP.
  - Label: industry name. Right count: `{n} CHECKERS`, or `NEXT STEP`.
  - Opening a bar shows an industry summary row first, with:
    - the plain description and sub-sectors;
    - tags: depth and legal status;
    - figures: groups and the market range (ESTIMATE);
    - upcoming rule changes, verified only;
    - sources (ⓘ).
- **Level 2, product types:** `ListRow`s under the open industry.
  - Title: product type name.
  - Meta: `{n} CHECKERS · {LEGAL BASIS}` plus a pain tag.
  - Action: `VIEW CHECKERS ↗`.
  - Sort: capacity pain first, then by checkers ascending.
- **Level 3, checkers:** clicking a product type replaces the product list with its checker list.
  - Each row shows: name; meta `{COUNTRY} · {PARENT GROUP} · NB {number}`; tags for checker type, legal status and `UK` if `ukApproved === true`.
  - It also shows a `ScoreBar` and an `OFFICIAL RECORD ↗` link.
  - Expanding a row shows the score breakdown, reasons and first-call questions.
  - A `← BACK TO PRODUCT TYPES` link sits at the top.
- **COUNT ONLY industries:** show counts by country and scheme instead of product types, with a note explaining why.
- **NEXT STEP industries:** show what data would be needed and where it lives.
- **URL state:** `?industry=medical&product=med_active_implants&checker=nb_0123`. Opening the URL restores the view and scrolls to `#explore`.
- **Empty states:** "No checkers match. Clear the search to see all." Always offer a reset.

### 5. Where the pain is (`#pain`, black)
- **`SectionHeader`:**
  - eyebrow `WHERE THE PAIN IS`;
  - H2 "Two kinds of pain, **two ways in**";
  - right note: "Thresholds: ≤ {5} checkers = capacity pain; ≥ {20} = competition pain. Change them in the market model notes."
- **Two columns, separated by a vertical rule.** Each holds:
  - a big stat (count of product types in that pain);
  - a ranked list of the top 10 product types: name, industry, checker count (thin bar), clickable into the explorer;
  - a one-paragraph "How Seamflow fits" note in Seamflow's own framing, with a link to the blog post (6.4 copy).
- **Columns:** left = **Capacity pain** (`--capacity` tags), right = **Competition pain** (`--competition` tags).

### 6. Platform deals (`#groups`, white)
- **`SectionHeader`:** eyebrow `PLATFORM DEALS`, H2 "Groups that span **many industries and countries**".
  - Right note: "Seamflow's blog: large TIC groups are standardising platforms across geographies."
- **Headline stat row (3 inline stats):** groups spanning 3+ industries; groups in 5+ countries; the largest platform-deal range (ESTIMATE).
- **`Heatmap`:**
  - rows = top 25 groups by platform reach; columns = industries;
  - extra columns: countries (number) and platform deal (range).
- **Interaction:** clicking a row opens a side panel (or bottom sheet on mobile) with the group's checkers, countries, industries, product types and an `OPEN IN EXPLORER` link.

### 7. Who to call first (`#targets`, white, ref 02 + 05)
- **`SectionHeader`:** eyebrow `WHO TO CALL FIRST`, H2 "15 starting points, **with the questions to ask**".
- **Filters:** joined square buttons/selects for industry, country, checker type and size, plus a `UK LENS` toggle (only if UK data exists).
- **`CategoryBar`:** `TOP TARGETS`, with count on the right.
- **`ListRow` × 15:**
  - title: checker name;
  - meta: `{INDUSTRY} · {COUNTRY} · {GROUP}`;
  - a `ScoreBar` on the right.
- **Expanded row:** a dark `UiCard status` with:
  - the reasons as rows tagged `WHY`;
  - the first-call questions as rows tagged `ASK`, with the first question's row in an accent border, like the "Human review NOW" row in ref 05;
  - an `OFFICIAL RECORD ↗` link.
- **Note under the list:** "Customer names aren't public, so some of these may already be customers. This list is a starting point, not a verdict."

### 8. Market size, your way (`#market`, black, ref 04)
- **`SectionHeader`:**
  - eyebrow `MARKET SIZE`;
  - H2 "Change the assumptions. **The market updates instantly.**";
  - right note: "Every input is an assumption. Replace them with Seamflow's real figures."
- **Controls row:** three `Slider`s (on black, with a white track line), each with its label, value and an `ASSUMPTION` tag. The `LOW` / `MID` / `HIGH` preset buttons set all three at once.
  - experts per checker (a multiplier on the size-band table: 0.5×–2×; shown as reviewers at a medium-sized checker, D-53);
  - price per expert per year (€1k–€20k; labelled "yearly software spend, per reviewer", D-53);
  - 3-year share (1%–30%).
- **`StatStrip` (4 cells), recomputed live in the browser with `lib/market.ts`:** total · core · upside · 3-year slice. Each shows its €, a range underneath and an `ESTIMATE` tag.
- **Below:** a per-industry bar list (white bars on black, labels left, € right) and the top 5 platform deals.
- **Formula disclosure:** a small mono line showing the formula, plus a `SEE FULL METHOD ↓` link.

### 9. Charts Seamflow could publish (`#charts`, white)
- **`SectionHeader`:** eyebrow `FOR SEAMFLOW'S BLOG OR DECK`, H2 "Three charts **built from public numbers**" (F-053, D-52).
  - Right note: "Seamflow's 11 posts make the qualitative case. These add numbers, all from public sources."
- **Three-cell hairline grid.** Each cell has:
  - the chart (ECharts, greys with an accent highlight, minimal gridlines, no legends where labels suffice);
  - a one-line takeaway;
  - the source and date;
  - a `DOWNLOAD PNG` button (ECharts `getDataURL`).

### 10. Method, sources & limits (`#method`, white, ref 03)
- **Layout:** left column `TocBox` (sticky on desktop) linking to the subsections; right column long-form text, max 72 characters per line.
- **Subsections:**
  1. Data sources (table: source, what we took, URL, access date)
  2. How industries and product types were built
  3. How parent groups and checker types were built
  4. Scarce and crowded thresholds (capacity and competition pain; the site says "Scarce" and "Crowded", D-55)
  5. Target score (formula + weights table)
  6. Market model (formula + assumptions table, with rationales)
  7. Depth by industry
  8. Known gaps and limits
  9. Seamflow posts used for framing (all 11, linked)
  10. ~~How this was built~~ (removed, D-52; the footer line covers it)
- **Limits list (plain, honest):**
  - registers can lag reality;
  - scope codes were translated into plain product types by hand;
  - sizes are banded estimates;
  - prices are assumptions;
  - there is no customer data;
  - this is a one-time snapshot.

### 11. Open questions (`#questions`, white, ref 02)
- **`CategoryBar`:** `OPEN QUESTIONS`, with count.
- **`ListRow`s:**
  - title: the question;
  - meta: `WHY IT MATTERS`;
  - expanded: why it matters and what would settle it.
- **Seed with:**
  - real reviewer counts per checker;
  - Seamflow's pricing model;
  - real queue lengths per product type;
  - which industries current customers are in;
  - how many checkers already run a modern platform;
  - the UK approved-body overlap.

### 12. About + footer (`#about`, white)
- **Layout:** a two-column hairline grid.
  - Left: "Why I built this" (one paragraph from `about.json`) and the role it's for (Special Projects).
  - Right: name, email, LinkedIn and portfolio link (`aswath.app`).
- **Footer:** the disclaimer from rule 6, the snapshot date, and a short "Sources" line linking to Method.

---

## 12. Interactions and state

- **URL params:** `industry`, `product`, `checker`, `group`, `q` (search), `f_industry`, `f_country`, `f_type`, `f_size`, `uk`, `preset`, `e` (experts multiplier), `p` (price), `s` (share).
- **Sharing:** every change uses `history.replaceState`; a shared link restores everything.
- **Search:** results are grouped as `CHECKERS` and `GROUPS`. Enter opens the first result; Esc clears.
- **Overlays:** at most one panel/sheet open at a time; Esc closes it; focus returns to the trigger.
- **No storage:** no `localStorage` and no cookies. State lives only in the URL.

---

## 13. Performance, SEO and sharing

- **Lighthouse (mobile):** performance ≥ 90, accessibility ≥ 95, best practices ≥ 95.
- **Loading:**
  - load `meta.json`, `industries.json`, `findings.json` and `assumptions.json` first;
  - lazy-load `checkers.json` and `groups.json` when `#explore` or `#groups` nears the viewport;
  - lazy-load ECharts.
- **Meta tags:**
  - `<title>`: "TIC Market Map — an independent analysis for Seamflow";
  - description: one sentence;
  - Open Graph image: a static 1200×630 PNG of the hero, generated by Playwright at build;
  - `noindex` meta (it's a private-ish link for the founders).
- **Favicon:** a simple square glyph, not Seamflow's logo.

---

## 14. Configuration

`.env.example` (laptop only, never deployed):
```
BUILDER_NAME=Aswath Suresh
BUILDER_EMAIL=
BUILDER_LINKEDIN=
BUILDER_SITE=https://aswath.app
SCRAPER_USER_AGENT=TICMarketMapBot/1.0 (+contact: ${BUILDER_EMAIL})
```
`tic export` writes builder details into `web/src/content/about.json`. The host gets **no** environment variables.

---

## 15. Milestones and acceptance checks

### M0: Research + scaffold (Day 1 morning)
- **Do:**
  - research NANDO (section 3 "Verify before coding") and write findings to `docs/DECISIONS.md`;
  - scaffold the repo (section 4);
  - build the design tokens and **all components** (section 10);
  - build every section with mock JSON marked `"_mock": true`;
  - set up Playwright to capture screenshots at 375 and 1440 px into `docs/screenshots/`.
- **Check:**
  - the page visually matches the reference *patterns* (hairline grid, square buttons, black/white rhythm, stat strip, category bars, connected panels, TOC box) when compared side by side with `docs/design-reference/`;
  - no Seamflow assets, logo or copied text;
  - disclaimer present;
  - keyboard navigation works.
- **Stop for review.**

### M1: NANDO fetch (Day 1)
- **Do:** fetch every legislation in section 3 with the polite fetcher, then parse bodies and their scopes.
- **Check:**
  - `tic check` prints counts per legislation;
  - MDR ≈ 51 and IVDR ≈ 19, with any difference explained;
  - the builder spot-checks 15 random checkers against NANDO (a checklist is printed);
  - parser unit tests pass.

### M2: Mapping, groups, types, sizes (Day 1 evening)
- **Do:** apply the industry map, product-type map (≤ 12 per industry), parent groups, checker types and size bands.
- **Check:**
  - every legislation maps to exactly one industry;
  - unmapped scope codes are logged and counted;
  - every multi-entity group and every `global_group` is listed for builder review;
  - tests pass.

### M3: Accreditation counts (+ UK lens) (Day 2 morning)
- **Do:**
  - UKAS counts for management systems and food;
  - DAkkS/COFRAC and the UK register only if time allows.
- **Check:** sources and access dates are stored; depth badges are correct; COUNT ONLY views render.

### M4: Models (Day 2)
- **Do:** pain, score, reasons, first-call questions, market model (Python + TypeScript), charts, export.
- **Check:**
  - changing any value in `assumptions.yaml` changes the output;
  - the Python and TypeScript market results match exactly on the real data;
  - every checker has a breakdown, ≥ 2 reasons and ≥ 2 questions;
  - every estimate carries a range;
  - total JSON size is within budget.

### M5: Page on real data (Day 2 evening)
- **Do:** remove all mock data and wire every section to the real files; write `findings.yaml` and `open_questions.yaml` from the actual data.
- **Check:**
  - no `"_mock"` left;
  - three clicks or fewer from the top to any checker;
  - URL state restores every view;
  - search works;
  - the CSV matches the JSON;
  - every number has an ⓘ with source and date;
  - Playwright smoke test passes on all sections at 375 px and 1440 px.

### M6: Trust pass + deploy (Day 3)
- **Do:**
  - re-verify every hero and stat number against the data files (print a table);
  - proofread all copy against section 7's tone rules;
  - run Lighthouse;
  - generate the OG image;
  - deploy to Vercel/Netlify;
  - test on a real phone.
- **Check:**
  - 2 people who know nothing about TIC understand the page in under 2 minutes;
  - Lighthouse targets met;
  - `grep` over `web/dist/` finds no keys, emails of individuals or phone numbers;
  - no text implies any named organisation is a Seamflow customer;
  - snapshot date correct;
  - extra spend = $0.
- **Hand over:** the live URL and a 5-line summary of what was built and what's unresolved.

### Definition of done
- [ ] One public link; a cold reader gets the four answers in under 2 minutes.
- [ ] Industry → product type → checker → group works in three clicks or fewer, on phone and laptop.
- [ ] Every count is traceable to an official source and date; every estimate is labelled with a range.
- [ ] Design follows the reference patterns without using any Seamflow brand assets.
- [ ] No personal data; no customer claims; disclaimer visible.
- [ ] Fully static; $0 spend; decisions and open questions documented.

---

## 16. Prompts for Claude Code

**First prompt (paste this):**
> Read SPEC.md end to end, and look at every image in docs/design-reference/. Then do milestone M0 only.
> 1. Research NANDO as described in section 3 ("Verify before coding") and write your findings to docs/DECISIONS.md.
> 2. Scaffold the repo from section 4.
> 3. Build the design tokens and every component in section 10, then all 12 sections from section 11 using mock JSON marked "_mock": true.
> 4. Capture Playwright screenshots at 375 px and 1440 px into docs/screenshots/.
>
> Show me the screenshots next to the design references, list anything you weren't sure about, and stop.

**Follow-up prompts (one per milestone):**
> Do M1 from SPEC.md. Run its checks and show me the results, including the 15-checker spot-check list, before committing.

> Do M2 from SPEC.md. Print every multi-entity group and every global_group for my review before committing.

> Do M3, then M4, from SPEC.md. Run all checks and show me the score and market outputs for the top 10 targets.

> Do M5 from SPEC.md. Show me fresh screenshots of every section at 375 px and 1440 px.

> Do M6 from SPEC.md. Print the number-verification table and the Lighthouse scores, then deploy and give me the URL.
