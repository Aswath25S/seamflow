# TIC Market Map

An independent, static one-page map of the organisations approved to test, inspect and certify
products in Europe, organised industry → product type → checker → parent group.
Spec: [SPEC.md](SPEC.md). Decisions and gaps: [docs/DECISIONS.md](docs/DECISIONS.md).

**Status:** first full build on **real data** (snapshot 2026-11-26).
- NANDO, the EU register of notified bodies, was read with a headless browser (DECISIONS D-01, option C).
- The data covers 19 laws and 812 approved checkers, and every per-law count matches NANDO's own.
- The UK register (optional lens) is collected.
- Still open for the builder: the items in [Open for the builder](#open-for-the-builder).

## Run it

```sh
# web: run from the repo root (each script forwards to web/; running inside web/ also works)
npm install            # installs web/ dependencies
npm run dev            # http://localhost:5173 (add `-- --host` to open it on your phone)
npm test               # unit tests (market model, Python parity, search, URL state)
npm run e2e            # Playwright smoke tests at 375 px and 1440 px
npm run screenshots    # writes docs/screenshots/
npm run og             # writes public/og.png (1200×630 hero)
npm run mock           # regenerate mock JSON (for UI work without real data)

# pipeline (plain Python; `uv sync` also works)
cd pipeline && python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/pytest
.venv/bin/tic --help
```

## From sources to site

```sh
cd pipeline
.venv/bin/tic fetch nando     # headless crawl (polite, resumable, cached in data/raw/nando/) + manual rows
                              #   -> data/clean/nando_notifications.csv; --no-crawl reuses the cache
.venv/bin/tic fetch uk        # UK register -> data/clean/uk_register.csv (polite, cached in data/raw/)
.venv/bin/tic build           # transforms + models; writes data/clean/review.md for the builder
.venv/bin/tic export          # web/public/data/*.json + tic_market_map.csv, about.json from .env
.venv/bin/tic check           # counts per legislation, data checks, 15-checker spot-check list
.venv/bin/tic verify          # every key number on the page vs a recomputation from the exported data
.venv/bin/tic all             # the above in order
```

Inputs the builder maintains are listed in [data/seed/README.md](data/seed/README.md).

## Open for the builder

These need a person and are not done:

- ~~**About text:**~~ done 2026-11-28: contact details are in `.env` (`BUILDER_EMAIL`, `BUILDER_LINKEDIN`,
  `BUILDER_GITHUB`), and the "why" paragraph shows under the About page title. Rewrite it in
  `web/src/content/about.json` any time.
- **Deploy:** import the repo into Vercel and set **Root Directory** to `web` (Settings → Build and
  Deployment), with no command overrides. `web/vercel.json` sets the commands, the page rewrites and the
  `noindex` header; the site is static. Then enable Web Analytics in the project's Analytics tab (D-56).
- ~~**Giving feedback:**~~ the in-site Feedback/Notes tool was removed before hosting (DECISIONS D-57). It now
  lives on as its own project, `~/Documents/Projects/feedback-agent`.
- **Checks only a person can do:**
  - ~~Tick the 15-body spot-check~~: done 2026-11-27. All 15 in [data/clean/spot_check.md](data/clean/spot_check.md)
    match NANDO, after the crawler fixes it led to (DECISIONS D-39, D-40).
  - The real-phone test.
  - The "two people" test (SPEC 12).
- **Optional:**
  - Accreditation counts for the count-only industries (`data/seed/accreditation_counts.yaml`).
  - Size overrides (`data/seed/size_overrides.csv`).
  - Group evidence for bodies that are their own group (`data/seed/parent_groups.csv`).
- **Questions for the founders:** see `data/seed/open_questions.yaml`. They are also shown on the page.
